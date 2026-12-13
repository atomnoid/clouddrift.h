import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import Stripe from 'stripe';
import { policiesReady } from './policies';
import { site } from './site';
import { authConfigured, databaseConfigured, db } from './supabase';
import { isDomestic, resolvedStatus, type Order, type Provider, type Snapshot } from './payment-state';

type Start = { reference: string; url: string | null };
type Notice = { id: string; reference?: string; payment?: string };
type Adapter = {
  start(order: Order): Promise<Start>;
  inspect(order: Order): Promise<Snapshot>;
  notice(raw: string, headers: Headers): Promise<Notice | null>;
};

const options = { timeout: 10000, maxNetworkRetries: 1 };
const stripeSecret = process.env.STRIPE_SECRET_KEY;
const stripeWebhook = process.env.STRIPE_WEBHOOK_SECRET;
const razorKey = process.env.RAZORPAY_KEY_ID;
const razorSecret = process.env.RAZORPAY_KEY_SECRET;
const razorWebhook = process.env.RAZORPAY_WEBHOOK_SECRET;
const mode = process.env.CHECKOUT_MODE;
const international = process.env.INTERNATIONAL_PROVIDER;
export function providerFor(region: Order['offer']): Provider | null {
  if (region === 'india') return 'razorpay';
  return international === 'stripe' || international === 'razorpay' ? international : null;
}
function validCredentials(provider: Provider) {
  const prefix = mode === 'live' ? 'live' : 'test';
  return provider === 'razorpay' ? Boolean(razorKey?.startsWith('rzp_'+prefix+'_') && razorSecret && razorWebhook) :
    Boolean(stripeSecret?.startsWith('sk_'+prefix+'_') && stripeWebhook);
}
export function checkoutReady(region: Order['offer'], hasRelease: boolean) {
  const provider = providerFor(region);
  return Boolean(hasRelease && !site.demo && authConfigured && databaseConfigured && provider &&
    (mode === 'sandbox' || mode === 'live') && validCredentials(provider) &&
    (region !== 'india' || mode === 'sandbox' || process.env.RAZORPAY_CAPTURE === 'manual') &&
    (region === 'india' || mode === 'sandbox' || process.env.INTERNATIONAL_APPROVED === '1') &&
    (mode === 'sandbox' || (policiesReady && process.env.SITE_URL && site.domain.startsWith('https://') &&
      process.env.RESEND_API_KEY && process.env.RECEIPT_FROM && process.env.CRON_SECRET)));
}
function stripe() {
  if (!stripeSecret) throw new Error('Stripe credentials missing');
  return new Stripe(stripeSecret, options);
}
const enc = encodeURIComponent;
const stripeAdapter: Adapter = {
  async start(order) {
    const session = await stripe().checkout.sessions.create({
      mode: 'payment', payment_method_types: ['card'], customer_email: order.email,
      client_reference_id: order.id, billing_address_collection: 'required',
      payment_intent_data: { metadata: { archive_order: order.id } },
      line_items: [{ quantity: 1, price_data: { currency: order.currency.toLowerCase(), unit_amount: order.amount,
        product_data: { name: site.name+' bundle' } } }],
      success_url: site.domain+'/checkout/return?order='+order.id,
      cancel_url: site.domain+'/checkout/return?order='+order.id,
    }, { idempotencyKey: order.id });
    if (!session.url) throw new Error('Checkout is unavailable');
    return { reference: session.id, url: session.url };
  },
  async inspect(order) {
    const api = stripe();
    const session = await api.checkout.sessions.retrieve(order.provider_ref!, { expand: ['payment_intent.latest_charge'] });
    if (session.client_reference_id !== order.id || session.id !== order.provider_ref || session.mode !== 'payment') throw new Error('Checkout reference mismatch');
    const intent = typeof session.payment_intent === 'object' ? session.payment_intent : null;
    const charge = typeof intent?.latest_charge === 'object' ? intent.latest_charge : null;
    const captured = Boolean(session.payment_status === 'paid' && intent?.status === 'succeeded' && charge?.paid && charge.captured);
    const currency = (session.currency || '').toUpperCase();
    if (captured && (intent?.amount_received !== session.amount_total || charge?.amount_captured !== session.amount_total ||
        intent.currency.toUpperCase() !== currency || charge.currency.toUpperCase() !== currency)) throw new Error('Stripe quote mismatch');
    const disputes: string[] = [];
    let refunded = 0;
    if (captured && charge?.disputed) {
      for await (const dispute of api.disputes.list({ charge: charge.id, limit: 100 })) disputes.push(dispute.status);
    }
    if (captured && charge?.amount_refunded) {
      for await (const refund of api.refunds.list({ charge: charge.id, limit: 100 })) {
        if (refund.status === 'succeeded' && refund.currency.toUpperCase() === currency) refunded += refund.amount;
      }
    }
    return { amount: session.amount_total ?? 0, currency, payment: captured ? intent!.id : null,
      country: session.customer_details?.address?.country || null,
      status: resolvedStatus(order.amount, refunded, disputes, captured, true,
        session.status === 'expired' || Boolean(intent?.last_payment_error)) };
  },
  async notice(raw, headers) {
    if (!stripeWebhook) throw new Error('Stripe webhook secret missing');
    const event = stripe().webhooks.constructEvent(raw, headers.get('stripe-signature') || '', stripeWebhook);
    if (event.livemode !== Boolean(stripeSecret?.startsWith('sk_live_'))) throw new Error('Wrong Stripe account mode');
    const object = event.data.object;
    if (object.object === 'checkout.session' && ['checkout.session.completed','checkout.session.async_payment_succeeded','checkout.session.async_payment_failed','checkout.session.expired'].includes(event.type)) {
      return { id: event.id, reference: object.id };
    }
    if (object.object === 'charge' && event.type === 'charge.refunded') {
      return { id: event.id, payment: typeof object.payment_intent === 'string' ? object.payment_intent : object.payment_intent?.id };
    }
    if (object.object === 'dispute' && event.type.startsWith('charge.dispute.')) {
      return { id: event.id, payment: typeof object.payment_intent === 'string' ? object.payment_intent : object.payment_intent?.id };
    }
    return null;
  },
};

type RazorOrder = { id: string; receipt: string; amount: number; currency: string };
type RazorPayment = { id: string; order_id: string; status: string; captured: boolean; amount: number; currency: string; amount_refunded: number; international?: boolean; method: string };
type RazorDispute = { payment_id: string; status: string };
type RazorRefund = { payment_id: string; status: string; amount: number; currency: string };
type Collection<T> = { items: T[]; has_more?: boolean };
async function razor<T>(path: string, body?: object): Promise<T> {
  if (!razorKey || !razorSecret) throw new Error('Razorpay credentials missing');
  const response = await fetch('https://api.razorpay.com/v1'+path, {
    method: body ? 'POST' : 'GET', cache: 'no-store', signal: AbortSignal.timeout(10000),
    headers: { Authorization: 'Basic '+Buffer.from(razorKey+':'+razorSecret).toString('base64'), 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!response.ok) throw new Error('Razorpay request failed with status '+response.status);
  return response.json() as Promise<T>;
}
async function razorDisputes(payment: string, since: string) {
  const statuses: string[] = [];
  for (let skip = 0; ; skip += 100) {
    const result = await razor<Collection<RazorDispute>>('/disputes?count=100&skip='+skip+'&from='+Math.floor(new Date(since).getTime()/1000));
    statuses.push(...result.items.filter(item => item.payment_id === payment).map(item => item.status));
    if (result.has_more === false || result.items.length < 100) return statuses;
    if (skip >= 900) throw new Error('Dispute reconciliation exceeds the per-order scan limit');
  }
}
function checkRazor(order: Order, other: RazorOrder) {
  if (other.amount !== order.amount || other.currency !== order.currency || other.receipt !== order.id) throw new Error('Razorpay quote mismatch');
}
async function razorRefunded(payment: RazorPayment) {
  if (!payment.amount_refunded && payment.status !== 'refunded') return 0;
  let refunded = 0;
  for (let skip = 0; ; skip += 100) {
    const result = await razor<Collection<RazorRefund>>('/payments/'+enc(payment.id)+'/refunds?count=100&skip='+skip);
    for (const item of result.items) {
      if (item.status === 'processed' && item.payment_id === payment.id && item.currency === payment.currency) refunded += item.amount;
    }
    if (result.items.length < 100) return refunded;
    if (skip >= 900) throw new Error('Refund reconciliation exceeds the per-order scan limit');
  }
}
const razorAdapter: Adapter = {
  async start(order) {
    const previous = (await razor<Collection<RazorOrder>>('/orders?receipt='+enc(order.id))).items.find(item => item.receipt === order.id);
    const linked = previous || await razor<RazorOrder>('/orders', { amount: order.amount, currency: order.currency, receipt: order.id, partial_payment: false });
    checkRazor(order, linked);
    return { reference: linked.id, url: null };
  },
  async inspect(order) {
    const ref = enc(order.provider_ref!);
    const [linked, attempts] = await Promise.all([razor<RazorOrder>('/orders/'+ref), razor<Collection<RazorPayment>>('/orders/'+ref+'/payments?count=100')]);
    checkRazor(order, linked);
    if (linked.id !== order.provider_ref) throw new Error('Razorpay order mismatch');
    const eligible = (item: RazorPayment) => order.offer !== 'india' || isDomestic(item.method, item.international);
    const belongs = (item: RazorPayment) => item.order_id === linked.id && item.amount === order.amount && item.currency === order.currency;
    let payment = attempts.items.find(item => belongs(item) && (item.status === 'captured' || item.status === 'refunded') &&
      (!order.provider_payment || item.id === order.provider_payment));
    if (!payment && !order.provider_payment) {
      const authorization = attempts.items.find(item => belongs(item) && item.status === 'authorized' && eligible(item));
      if (authorization && process.env.RAZORPAY_CAPTURE === 'manual') {
        try { payment = await razor<RazorPayment>('/payments/'+enc(authorization.id)+'/capture', { amount: order.amount, currency: order.currency }); }
        catch { payment = await razor<RazorPayment>('/payments/'+enc(authorization.id)); }
      }
    }
    if (payment && (!belongs(payment) || !['captured','refunded'].includes(payment.status))) payment = undefined;
    const [disputes, refunded] = payment ? await Promise.all([razorDisputes(payment.id, order.created_at), razorRefunded(payment)]) : [[], 0];
    const failed = attempts.items.length > 0 && attempts.items.every(item => item.status === 'failed' || (item.status === 'authorized' && !eligible(item)));
    return { amount: linked.amount, currency: linked.currency, payment: payment?.id || null,
      country: payment && isDomestic(payment.method, payment.international) ? 'IN' : null,
      status: resolvedStatus(order.amount, refunded, disputes, Boolean(payment), !payment || eligible(payment), failed) };
  },
  async notice(raw, headers) {
    if (!razorWebhook) throw new Error('Razorpay webhook secret missing');
    const signature = headers.get('x-razorpay-signature') || '';
    const expected = createHmac('sha256', razorWebhook).update(raw).digest();
    if (!/^[\da-f]{64}$/i.test(signature) || !timingSafeEqual(expected, Buffer.from(signature,'hex'))) throw new Error('Invalid Razorpay signature');
    const event = JSON.parse(raw);
    if (!['order.paid','payment.authorized','payment.captured','payment.failed','refund.processed'].includes(event.event) && !/^payment\.dispute\./.test(event.event)) return null;
    const id = headers.get('x-razorpay-event-id') || createHash('sha256').update(raw).digest('hex');
    const reference = event.payload?.order?.entity?.id || event.payload?.payment?.entity?.order_id;
    const payment = event.payload?.payment?.entity?.id || event.payload?.refund?.entity?.payment_id || event.payload?.dispute?.entity?.payment_id;
    return { id, reference, payment };
  },
};

export const providers: Record<Provider, Adapter> = { razorpay: razorAdapter, stripe: stripeAdapter };
export async function orderForNotice(provider: Provider, notice: Notice): Promise<Order | null> {
  let reference = notice.reference;
  if (!reference && notice.payment && provider === 'razorpay') reference = (await razor<RazorPayment>('/payments/'+enc(notice.payment))).order_id;
  if (!reference && notice.payment && provider === 'stripe') {
    reference = (await stripe().checkout.sessions.list({ payment_intent: notice.payment, limit: 1 })).data[0]?.id;
  }
  if (!reference) return null;
  const { data, error } = await db().from('orders').select('*').eq('provider', provider).eq('provider_ref', reference).maybeSingle();
  if (error) throw error;
  return data;
}

export async function reconcile(order: Order, event: string) {
  if (!order.provider_ref) return order.status;
  const observed = new Date().toISOString();
  const result = await providers[order.provider].inspect(order);
  const { data, error } = await db().rpc('apply_payment', { p_order: order.id, p_provider: order.provider,
    p_reference: order.provider_ref, p_payment: result.payment, p_event: event, p_amount: result.amount,
    p_currency: result.currency, p_status: result.status, p_country: result.country, p_observed: observed });
  if (error) throw error;
  return data as Order['status'];
}

export function constantTimeToken(actual: string | null, expected?: string) {
  if (!actual || !expected) return false;
  return timingSafeEqual(createHash('sha256').update(actual).digest(), createHash('sha256').update(expected).digest());
}
