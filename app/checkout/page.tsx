import Link from 'next/link';
import { redirect } from 'next/navigation';
import { PageIntro } from '@/components/archive';
import { privateRelease } from '@/lib/content';
import { privateMetadata } from '@/lib/metadata';
import { checkoutReady } from '@/lib/payments';
import { offers, promise, regionFrom } from '@/lib/site';
import { entitled, user } from '@/lib/supabase';
import { PayButton } from './pay-button';
export const dynamic = 'force-dynamic';
export const metadata = { ...privateMetadata, title: 'Checkout' };

export default async function Checkout({ searchParams }: { searchParams: Promise<{ region?: string }> }) {
  const region = regionFrom((await searchParams).region);
  const account = await user();
  const offer = offers[region];
  const enabled = checkoutReady(region, Boolean(await privateRelease()));
  if (enabled && !account) redirect('/login?next=checkout&region='+region);
  if (account && await entitled(account.id)) redirect('/library');
  return <div className="shell page narrow"><PageIntro meta="CHECKOUT" title="Review your purchase.">{promise}</PageIntro>
    <div className="panel stack"><p>{offer.label} · One-time purchase</p><div className="price-big">{offer.price} <small>{offer.currency}</small></div>
      {region === 'india' && <p>Use an eligible India-issued card, UPI, or Indian net banking. Payment details determine eligibility.</p>}
      {enabled && account ? <>
        <p>Purchasing for <strong>{account.email}</strong>.</p>
        {process.env.CHECKOUT_MODE === 'sandbox' && <p className="notice">Sandbox checkout. Use test payment details.</p>}
        <p>By continuing, you agree to the <Link className="text-link" href="/terms">terms</Link> and <Link className="text-link" href="/license">license</Link>. See the <Link className="text-link" href="/refunds">refund policy</Link>.</p>
        <PayButton region={region}/>
      </> : <p className="notice">Checkout is currently closed.</p>}
      <Link href="/bundle" className="text-link">Return to the bundle</Link>
    </div>
  </div>;
}
