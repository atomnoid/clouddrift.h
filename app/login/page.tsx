import { redirect } from 'next/navigation';
import { PageIntro } from '@/components/archive';
import { privateMetadata } from '@/lib/metadata';
import { destination, regionFrom } from '@/lib/site';
import { authConfigured, user } from '@/lib/supabase';
import { SignInForm } from './form';
export const metadata = { ...privateMetadata, title: 'Sign in' };
export const dynamic = 'force-dynamic';
export default async function Login({ searchParams }: { searchParams: Promise<{ next?: string; region?: string; error?: string }> }) {
  const params = await searchParams;
  const next = destination(params.next);
  const region = regionFrom(params.region);
  if (await user()) redirect(next === 'checkout' ? '/checkout?region='+region : '/library');
  return <div className="shell page narrow"><PageIntro meta="BUYER ACCESS" title="Sign in.">Use a link or short code sent to your email. If you’re in Instagram’s browser, you can copy the code back here.</PageIntro>
    {params.error === 'link' && <p className="notice">That sign-in link expired or has already been used. Request a fresh email.</p>}
    <SignInForm next={next} region={region} configured={authConfigured}/>
  </div>;
}
