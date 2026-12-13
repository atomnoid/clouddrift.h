import { randomUUID } from 'node:crypto';
import { json } from '@/lib/http';
import { constantTimeToken, reconcile } from '@/lib/payments';
import { deliverPurchaseMail } from '@/lib/mail';
import { db } from '@/lib/supabase';
export const maxDuration = 60;
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  if (!constantTimeToken(request.headers.get('authorization'), process.env.CRON_SECRET && 'Bearer '+process.env.CRON_SECRET)) return json({}, 401);
  const client = db();
  const now = new Date();
  const older = new Date(now.getTime()-1800000).toISOString();
  const cutoff = new Date(now.getTime()-45*86400000).toISOString();
  const [recent, established] = await Promise.all([
    client.from('orders').select('*').not('provider_ref','is',null).in('status',['pending','failed']).gte('created_at',cutoff)
      .or('checked_at.is.null,checked_at.lt.'+older).order('checked_at',{ascending:true,nullsFirst:true}).limit(10),
    client.from('orders').select('*').not('provider_ref','is',null).in('status',['paid','partial_refund','disputed','region_review'])
      .or('checked_at.is.null,checked_at.lt.'+older).order('checked_at',{ascending:true,nullsFirst:true}).limit(10),
  ]);
  if (recent.error || established.error) return json({ message: 'Order query failed' }, 503);
  const checks = await Promise.allSettled([...recent.data, ...established.data].map(async order => {
    const { error } = await client.from('orders').update({ checked_at: now.toISOString() }).eq('id',order.id);
    if (error) throw error;
    await reconcile(order,'scheduled:'+randomUUID());
  }));
  const { data: mail, error } = await client.from('purchase_mail').select('order_id,orders!inner(status)').is('sent_at',null)
    .in('orders.status',['paid','partial_refund','disputed']).order('attempted_at',{ascending:true,nullsFirst:true}).limit(24);
  if (error) return json({ message: 'Outbox query failed' }, 503);
  await Promise.allSettled(mail.map(item => deliverPurchaseMail(item.order_id)));
  return json({ checked: checks.length, retry: checks.filter(item => item.status === 'rejected').length });
}
