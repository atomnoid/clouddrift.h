import { NextResponse } from 'next/server';
import { record } from '@/lib/analytics';
import { privateRelease } from '@/lib/content';
import { json, privateHeaders, trafficCountry } from '@/lib/http';
import { db, entitled, user } from '@/lib/supabase';

export const dynamic = 'force-dynamic';
export async function GET(request: Request) {
  const account = await user();
  if (!account) return json({ message: 'Sign in to download.' }, 401);
  if (!await entitled(account.id)) return json({ message: 'Purchase access is required.' }, 403);
  const release = await privateRelease();
  if (!release) return json({ message: 'A release is not available.' }, 404);
  const { data, error } = await db().storage.from('private-bundles').createSignedUrl(release.object_key, 90, { download: 'source-archive-v'+release.version+'.zip' });
  if (error || !data) return json({ message: 'Could not prepare this download.' }, 503);
  await record('download', { country: trafficCountry(request) });
  return NextResponse.redirect(data.signedUrl, { status: 303, headers: { ...privateHeaders, 'Referrer-Policy': 'no-referrer' } });
}
