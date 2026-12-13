import { z } from 'zod';
import { record } from '@/lib/analytics';
import { json, sameOrigin, trafficCountry } from '@/lib/http';
export const dynamic = 'force-dynamic';

const trackingCode = z.string().regex(/^[a-z0-9][a-z0-9_-]{0,47}$/i).optional();
const envelope = z.object({
  event: z.enum(['reel_referral','project_view','web_vital']),
  path: z.string().regex(/^\/(bundle|work\/[a-z0-9]+(?:-[a-z0-9]+)*)?$/).max(140),
  source: trackingCode, campaign: trackingCode,
  metric: z.enum(['CLS','LCP','INP']).optional(),
  value: z.number().min(0).max(300000).optional(),
  device: z.enum(['mobile','desktop']).optional(),
});
export async function POST(request: Request) {
  if (!sameOrigin(request)) return json({}, 403);
  const raw = await request.text();
  if (raw.length > 1000) return json({}, 413);
  let body: unknown;
  try { body = JSON.parse(raw); } catch { return json({}, 400); }
  const input = envelope.safeParse(body);
  if (!input.success) return json({}, 400);
  const { event, ...data } = input.data;
  await record(event, { ...data, country: trafficCountry(request) });
  return new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } });
}
