import { z } from 'zod';
import { record } from '@/lib/analytics';
import { privateRelease } from '@/lib/content';
import { json, sameOrigin, trafficCountry } from '@/lib/http';
import { checkoutReady, providerFor, providers } from '@/lib/payments';
import type { Order } from '@/lib/payment-state';
import { offers, site } from '@/lib/site';
import { db, entitled, user } from '@/lib/supabase';

export const maxDuration = 50;
const marker = z.string().regex(/^[a-z0-9][a-z0-9_-]{0,47}$/i).optional();
const payload = z.object({ region: z.enum(['india','international']), requestId: z.uuid(), source: marker, campaign: marker });
export async function POST(request: Request) {
  if (!sameOrigin(request)) return json({ message: 'Open checkout from the bundle page.' }, 403);
  const account = await user();
  if (!account) return json({ message: 'Sign in again before checkout.' }, 401);
  const body = payload.safeParse(await request.json().catch(() => null));
  if (!body.success) return json({ message: 'Choose an available offer.' }, 400);
  const { region, requestId, source, campaign } = body.data;
  try {
    const release = await privateRelease();
    if (!release || !checkoutReady(region, true)) return json({ message: 'Checkout is currently closed.' }, 503);
    const client = db();
    if (await entitled(account.id)) return json({ url: '/library' });
    const { data: archive, error: storageError } = await client.storage.from('private-bundles').info(release.object_key);
    if (storageError || Number(archive?.size) !== release.size) return json({ message: 'Checkout will reopen when the current release is available.' }, 503);
    const quote = offers[region];
    const provider = providerFor(region)!;
    const country = trafficCountry(request);
    const { error: saveError } = await client.from('orders').upsert({
      user_id: account.id, request_id: requestId, offer: region, amount: quote.amount, currency: quote.currency, provider,
      email: account.email, policy_version: process.env.APPROVED_POLICY_VERSION || 'sandbox', traffic_country: country, source, campaign,
    }, { onConflict: 'user_id,request_id', ignoreDuplicates: true });
    if (saveError) throw saveError;
    const { data, error } = await client.from('orders').select('*').eq('user_id', account.id).eq('request_id', requestId).single();
    if (error) throw error;
    const order: Order = data;
    if (order.offer !== region || order.provider !== provider) return json({ message: 'Reload the page before choosing another price.' }, 409);
    if (order.status !== 'pending') return json({ url: '/checkout/return?order='+order.id });
    let reference = order.provider_ref;
    let url = order.checkout_url;
    if (!reference) {
      const now = new Date().toISOString();
      const stale = new Date(Date.now()-90000).toISOString();
      const { data: lock, error: lockError } = await client.from('orders').update({ checkout_lock: now }).eq('id', order.id).is('provider_ref', null)
        .or('checkout_lock.is.null,checkout_lock.lt.'+stale).select('id').maybeSingle();
      if (lockError) throw lockError;
      if (!lock) return json({ message: 'Checkout is being prepared. Try again shortly.' }, 409);
      const session = await providers[provider].start(order);
      reference = session.reference;
      url = session.url;
      const { error: linkError } = await client.from('orders').update({ provider_ref: reference, checkout_url: url, checkout_lock: null }).eq('id', order.id).eq('checkout_lock', now);
      if (linkError) throw linkError;
      await record('checkout_started', { country, source, campaign });
    }
    return json({ id: order.id, reference, url, key: provider === 'razorpay' ? process.env.RAZORPAY_KEY_ID : undefined,
      amount: order.amount, currency: order.currency, name: site.name, email: account.email });
  } catch (error) {
    console.error('Checkout initialization failed', error instanceof Error ? error.message : 'database error');
    return json({ message: 'Checkout is temporarily unavailable. Please try again.' }, 503);
  }
}
