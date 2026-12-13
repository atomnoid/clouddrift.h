'use client';
import { useRef, useState } from 'react';
import { LockKeyhole } from 'lucide-react';
import { type Region } from '@/lib/site';
import { attribution } from '@/components/analytics';

type CheckoutOptions = { key: string; order_id: string; amount: number; currency: string; name: string;
  prefill: { email: string }; handler: () => void; modal: { ondismiss: () => void }; theme: { color: string } };
type RazorConstructor = new (options: CheckoutOptions) => { open(): void };
let sdk: Promise<RazorConstructor> | null = null;
function loadRazorpay(): Promise<RazorConstructor> {
  if (sdk) return sdk;
  sdk = new Promise<RazorConstructor>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => {
      const Constructor = (window as Window & { Razorpay?: RazorConstructor }).Razorpay;
      if (Constructor) resolve(Constructor); else reject(new Error('Checkout script unavailable'));
    };
    script.onerror = () => { script.remove(); reject(new Error('Checkout script unavailable')); };
    document.head.append(script);
  }).catch(error => { sdk = null; throw error; });
  return sdk;
}

export function PayButton({ region }: { region: Region }) {
  const requestId = useRef<string>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  async function begin() {
    setBusy(true);
    setMessage('');
    try {
      requestId.current ||= crypto.randomUUID();
      const response = await fetch('/api/checkout', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ region, requestId: requestId.current, ...attribution() }) });
      const checkout = await response.json();
      if (!response.ok) throw new Error(checkout.message || 'Unable to open checkout.');
      if (checkout.url) { location.assign(checkout.url); return; }
      const Razorpay = await loadRazorpay();
      const returnPath = '/checkout/return?order='+checkout.id;
      new Razorpay({
        key: checkout.key, order_id: checkout.reference, amount: checkout.amount, currency: checkout.currency,
        name: checkout.name, prefill: { email: checkout.email },
        handler: () => location.assign(returnPath),
        modal: { ondismiss: () => location.assign(returnPath) }, theme: { color: '#153746' },
      }).open();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Unable to open checkout.');
      setBusy(false);
    }
  }
  return <><button onClick={begin} className="button button-primary" disabled={busy}><LockKeyhole size={17}/>{busy ? 'Opening checkout…' : 'Continue to payment'}</button>
    <p className="form-message" role="status">{message}</p></>;
}
