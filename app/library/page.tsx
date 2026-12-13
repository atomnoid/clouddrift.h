import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ArrowDownToLine } from 'lucide-react';
import { signOut } from '@/app/login/actions';
import { BuyLink, PageIntro } from '@/components/archive';
import { privateRelease, projects } from '@/lib/content';
import { privateMetadata } from '@/lib/metadata';
import { formatDate, formatSize } from '@/lib/site';
import { entitled, user } from '@/lib/supabase';

export const metadata = { ...privateMetadata, title: 'My library' };
export const dynamic = 'force-dynamic';

export default async function Library() {
  const account = await user();
  if (!account) redirect('/login?next=library');
  const access = await entitled(account.id);
  const release = access ? await privateRelease() : null;
  const included = release ? (await projects()).filter(project => release.project_ids.includes(project.id)) : [];
  return <div className="shell page narrow"><PageIntro meta="BUYER LIBRARY" title="My library.">Signed in as {account.email}</PageIntro>
    <div className="panel prose">
      {release ? <><p className="eyebrow">LATEST RELEASE</p><h2>Version {release.version}</h2><p>{formatDate(release.published_at)} · {formatSize(release.size)} · ZIP</p><p>{release.notes}</p>
        <div><a className="button button-primary" href="/api/download"><ArrowDownToLine size={18}/> Download ZIP</a></div>
        {included.length > 0 && <><h3>Included projects</h3><ul>{included.map(item => <li key={item.id}><Link href={'/work/'+item.slug}>{item.title}</Link></li>)}</ul></>}
      </> : access ? <p>Your purchase is active. The archive will appear here once a release is available.</p> :
        <><h2>Get access to the archive</h2><p>A single purchase unlocks the current bundle and future releases.</p><div><BuyLink/></div></>}
      <p>Paid with another email? <Link href="/support">Contact support</Link> with your order reference.</p>
      <form action={signOut}><button className="button button-glass">Sign out</button></form>
    </div></div>;
}
