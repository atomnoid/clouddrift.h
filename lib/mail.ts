import { site } from './site';
import { db } from './supabase';

export async function deliverPurchaseMail(orderId: string) {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.RECEIPT_FROM;
  if (!key || !from) return;
  const client = db();
  const { data: entry } = await client.from('purchase_mail').select('attempts,attempted_at').eq('order_id', orderId).is('sent_at', null).maybeSingle();
  if (!entry || (entry.attempted_at && Date.now()-Date.parse(entry.attempted_at)<120000)) return;
  const { data: order } = await client.from('orders').select('email,status').eq('id', orderId).single();
  if (!order || !['paid','partial_refund','disputed'].includes(order.status)) return;
  const { data: claim } = await client.from('purchase_mail').update({ attempts: entry.attempts+1, attempted_at: new Date().toISOString() })
    .eq('order_id', orderId).eq('attempts', entry.attempts).is('sent_at', null).select('order_id').maybeSingle();
  if (!claim) return;
  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST', signal: AbortSignal.timeout(7000),
      headers: { Authorization: 'Bearer '+key, 'Content-Type': 'application/json', 'Idempotency-Key': 'archive/'+orderId },
      body: JSON.stringify({ from, to: [order.email], subject: 'Your '+site.name+' purchase',
        text: 'Your payment is confirmed. Sign in with the verified email address you used at checkout to download the latest ZIP.\n\n'+site.domain+'/library\n\nOrder reference: '+orderId }),
    });
    if (response.ok) await client.from('purchase_mail').update({ sent_at: new Date().toISOString() }).eq('order_id', orderId);
    else console.error('Purchase email provider returned', response.status);
  } catch { console.error('Purchase email will retry'); }
}
