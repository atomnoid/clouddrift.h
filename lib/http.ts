import { NextResponse } from 'next/server';
import { site } from './site';
export const privateHeaders = { 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex, nofollow' };
export function json(data: object, status = 200) { return NextResponse.json(data, { status, headers: privateHeaders }); }
export function sameOrigin(request: Request) { return request.headers.get('origin') === site.domain; }
export function regionCode(value?: string | null) { return value && /^[A-Z]{2}$/.test(value) ? value : null; }
export function trafficCountry(request: Request) {
  return process.env.VERCEL === '1' ? regionCode(request.headers.get('x-vercel-ip-country')) : null;
}
