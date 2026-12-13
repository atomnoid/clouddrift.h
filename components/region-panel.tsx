'use client';
import { useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, Folder } from 'lucide-react';
import { offers, promise, type Region } from '@/lib/site';

export function RegionPanel({ availability, mode }: { availability: Record<Region, boolean>; mode: string }) {
  const [region, setRegion] = useState<Region>(availability.india && !availability.international ? 'india' : 'international');
  const offer = offers[region];
  return <aside className="panel stack purchase-panel" aria-label="Bundle price">
    <p className="eyebrow">One-time purchase</p>
    <fieldset><legend>Choose your checkout region</legend><div className="region-switch">{(Object.keys(offers) as Region[]).map(key =>
      <button className="button button-glass" key={key} type="button" aria-pressed={key === region} onClick={() => setRegion(key)}>{offers[key].label}</button>
    )}</div></fieldset>
    <div className="price-big" aria-live="polite">{offer.price} <small>{offer.currency}</small></div>
    <p>{promise}</p>
    {region === 'india' && <p>The India price requires an eligible domestic payment method.</p>}
    {availability[region] ? <Link className="button button-primary" href={'/checkout?region='+region}>Continue to checkout <ArrowUpRight size={18}/></Link> : <p className="notice">Checkout is currently closed.</p>}
    {availability[region] && mode === 'sandbox' && <p className="notice">Test checkout uses sandbox payment details.</p>}
    <Link className="button button-glass" href="/library"><Folder size={16}/> Open My Library</Link>
    <p><Link href="/license" className="text-link">License</Link> · <Link href="/refunds" className="text-link">Refunds</Link></p>
  </aside>;
}
