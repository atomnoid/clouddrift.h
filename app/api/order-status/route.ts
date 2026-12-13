import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { json, sameOrigin } from '@/lib/http';
import { deliverPurchaseMail } from '@/lib/mail';
import { accessStates } from '@/lib/payment-state';
import { reconcile } from '@/lib/payments';
import { db, user } from '@/lib/supabase';
export const maxDuration = 50;

export async function POST(request: Request) {
  if (!sameOrigin(request)) return json({}, 403);
  const account = await user();
  if (!account) return json({}, 401);
  const body = z.object({ id: z.uuid() }).safeParse(await request.json().catch(() => null));
  if (!body.success) return json({}, 400);
  const client = db();
  const { data: order, error } = await client.from('orders').select('*').eq('id', body.data.id).eq('user_id', account.id).maybeSingle();
  if (error) return json({}, 503);
  if (!order) return json({}, 404);
  if (!order.provider_ref || !['pending','failed'].includes(order.status)) return json({ status: order.status });
  const { data: locked } = await client.from('orders').update({ checked_at: new Date().toISOString() }).eq('id', order.id)
    .or('checked_at.is.null,checked_at.lt.'+new Date(Date.now()-12000).toISOString()).select('*').maybeSingle();
  if (!locked) return json({ status: order.status });
  try {
    const status = await reconcile(locked, 'return:'+randomUUID());
    if (accessStates.includes(status)) await deliverPurchaseMail(order.id);
    return json({ status });
  } catch { return json({ status: order.status, temporarilyUnavailable: true }); }
}
