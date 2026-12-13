export type Provider = 'razorpay' | 'stripe';
export type PaymentStatus = 'pending' | 'failed' | 'paid' | 'partial_refund' | 'refunded' | 'disputed' | 'chargeback' | 'region_review';
export type Snapshot = { amount: number; currency: string; payment: string | null; status: PaymentStatus; country: string | null };
export type Order = {
  id: string; user_id: string; offer: 'india' | 'international'; amount: number; currency: string; provider: Provider;
  provider_ref: string | null; provider_payment: string | null; checkout_url: string | null;
  email: string; status: PaymentStatus; created_at: string;
};
export function resolvedStatus(amount: number, refunded: number, disputes: string[], captured: boolean, eligible: boolean, failed = false): PaymentStatus {
  if (!captured) return failed ? 'failed' : 'pending';
  if (refunded >= amount) return 'refunded';
  if (disputes.some(status => ['lost', 'accepted'].includes(status))) return 'chargeback';
  if (!eligible) return 'region_review';
  if (disputes.some(status => !['won', 'closed', 'warning_closed', 'prevented'].includes(status))) return 'disputed';
  return refunded > 0 ? 'partial_refund' : 'paid';
}
export const accessStates: PaymentStatus[] = ['paid', 'partial_refund', 'disputed'];
export function isDomestic(method: string, international?: boolean | null) {
  return international === false && ['card', 'upi', 'netbanking'].includes(method);
}
