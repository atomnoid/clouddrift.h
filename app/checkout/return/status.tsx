'use client';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { accessStates, type PaymentStatus } from '@/lib/payment-state';

const terminal = ['refunded','chargeback','region_review', ...accessStates];
const copy: Record<PaymentStatus, string> = {
  pending: 'We’re waiting for confirmation. You can close this page and check your library later.',
  failed: 'The latest payment attempt was declined or incomplete. Check again if you’ve been charged, or return to the bundle to retry.',
  paid: 'Your payment is confirmed. The current ZIP and future releases are available in your library.',
  partial_refund: 'Your payment has been partially refunded. This order still gives you library access.',
  refunded: 'This order was refunded. Your library shows access from any other purchases.',
  disputed: 'This payment is under review. Your library access remains active while the dispute is open.',
  chargeback: 'The payment dispute was resolved as a chargeback. Your library shows access from any other purchases.',
  region_review: 'The payment method did not qualify for India pricing. Contact support with your order reference for help.',
};

export function OrderStatus({ id, initial, region }: { id: string; initial: PaymentStatus; region: string }) {
  const [status, setStatus] = useState(initial);
  const [unavailable, setUnavailable] = useState(false);
  const [busy, setBusy] = useState(false);
  const poll = useCallback(async () => {
    setBusy(true);
    try {
      const response = await fetch('/api/order-status', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id }) });
      if (!response.ok) throw new Error('Status unavailable');
      const next = await response.json();
      setStatus(next.status);
      setUnavailable(Boolean(next.temporarilyUnavailable));
    } catch { setUnavailable(true); }
    finally { setBusy(false); }
  }, [id]);
  useEffect(() => {
    if (terminal.includes(status)) return;
    const first = window.setTimeout(poll, 100);
    const repeat = window.setInterval(poll, 14000);
    const stop = window.setTimeout(() => window.clearInterval(repeat), 52000);
    return () => { window.clearTimeout(first); window.clearInterval(repeat); window.clearTimeout(stop); };
  }, [poll, status]);
  return <div className="panel stack">
    <p role="status">{copy[status]}</p>
    {unavailable && <p className="form-message" role="status">Status is temporarily unavailable. Check again in a moment.</p>}
    <p className="eyebrow">ORDER {id}</p>
    <div className="hero-actions">
      {accessStates.includes(status) && <Link className="button button-primary" href="/library">Open My Library</Link>}
      {!terminal.includes(status) && <button type="button" className="button button-glass" disabled={busy} onClick={poll}>{busy ? 'Checking…' : 'Check payment status'}</button>}
      {status === 'failed' && <Link className="button button-glass" href={'/checkout?region='+region}>Try payment again</Link>}
      <Link className="button button-glass" href="/support">Contact support</Link>
    </div>
  </div>;
}
