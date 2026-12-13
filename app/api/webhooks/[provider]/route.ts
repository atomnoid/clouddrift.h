import { json } from '@/lib/http';
import { deliverPurchaseMail } from '@/lib/mail';
import { orderForNotice, providers, reconcile } from '@/lib/payments';
import { accessStates } from '@/lib/payment-state';
export const maxDuration = 60;

export async function POST(request: Request, { params }: { params: Promise<{ provider: string }> }) {
  const provider = (await params).provider;
  if (provider !== 'razorpay' && provider !== 'stripe') return json({}, 404);
  let event;
  try { event = await providers[provider].notice(await request.text(), request.headers); }
  catch { return json({ message: 'Invalid event signature' }, 400); }
  if (!event) return json({ received: true });
  try {
    const order = await orderForNotice(provider, event);
    if (!order) return json({ received: true });
    const status = await reconcile(order, event.id);
    if (accessStates.includes(status)) await deliverPurchaseMail(order.id);
    return json({ received: true });
  } catch {
    return json({ message: 'Verification pending' }, 503);
  }
}
