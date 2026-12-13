import { verifyLink } from '@/app/login/actions';
import { PageIntro } from '@/components/archive';
import { privateMetadata } from '@/lib/metadata';
import { destination, regionFrom } from '@/lib/site';
export const metadata = { ...privateMetadata, title: 'Verify email', referrer: 'no-referrer' as const };
export const dynamic = 'force-dynamic';
export default async function Confirm({ searchParams }: { searchParams: Promise<{ next?: string; region?: string; token_hash?: string }> }) {
  const params = await searchParams;
  return <div className="shell page narrow"><PageIntro meta="EMAIL VERIFICATION" title="Continue to the archive."/><form className="panel stack" action={verifyLink}>
    <input type="hidden" name="next" value={destination(params.next)}/><input type="hidden" name="region" value={regionFrom(params.region)}/><input type="hidden" name="token_hash" value={params.token_hash || ''}/>
    <button className="button button-primary">Verify email and sign in</button>
  </form></div>;
}
