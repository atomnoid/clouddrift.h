import Link from 'next/link';
import { notFound } from 'next/navigation';
import { PageIntro } from '@/components/archive';
import { metadata } from '@/lib/metadata';
import { policies } from '@/lib/policies';
import { site } from '@/lib/site';

const pages = {
  about: { title: 'About the archive', description: 'The creator and the experiments behind '+site.name+'.' },
  support: { title: 'Support', description: 'Help with sign-in, orders, account access, and downloads.' },
  ...policies,
};
type Props = { params: Promise<{ info: string }> };
function getPage(info: string) {
  if (!Object.hasOwn(pages, info)) notFound();
  return pages[info as keyof typeof pages];
}
export function generateStaticParams() { return Object.keys(pages).map(info => ({ info })); }
export async function generateMetadata({ params }: Props) {
  const { info } = await params;
  const page = getPage(info);
  return metadata(page.title, page.description, '/'+info);
}
export default async function Info({ params }: Props) {
  const { info } = await params;
  const page = getPage(info);
  return <div className="shell page narrow"><PageIntro meta="ARCHIVE INFORMATION" title={page.title+'.'}>{page.description}</PageIntro>
    <div className="panel prose">
      {info === 'about' && <><p>{site.name} is maintained by {site.creator}. It collects creative coding projects, notes on how they work, and the source folders released alongside new reels.</p><p><Link href="/work">Browse the projects</Link>{site.instagram && <> or <a href={'https://www.instagram.com/'+encodeURIComponent(site.instagram)+'/'}>find @{site.instagram} on Instagram</a></>}.</p></>}
      {info === 'support' && <><h2>Account or download help</h2><p>Use the email you verified before checkout to open your library. If you paid through a different email address, share the order reference with support so the purchase can be located.</p><p>{site.support ? <a href={'mailto:'+site.support}>{site.support}</a> : 'The support address will be published before checkout opens.'}</p><p><Link href="/library">Open My Library</Link> · <Link href="/refunds">Refund policy</Link></p></>}
      {'text' in page && (page.text ? page.text.split(/\r?\n\s*\r?\n/).map((paragraph, index) => <p key={index} style={{ whiteSpace: 'pre-line' }}>{paragraph}</p>) : <p>Creator-approved {info === 'license' ? 'license terms covering commercial use and redistribution' : page.title.toLowerCase()+' information'} will be published before live checkout opens.</p>)}
    </div>
  </div>;
}
