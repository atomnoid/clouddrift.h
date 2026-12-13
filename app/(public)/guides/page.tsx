import Link from 'next/link';
import { PageIntro } from '@/components/archive';
import { guides } from '@/lib/content';
import { metadata as pageMetadata } from '@/lib/metadata';
import { site } from '@/lib/site';
export const revalidate = 300;
export const metadata = pageMetadata('Creative coding guides', 'Learn the techniques from the archive with step-by-step walkthroughs and code examples.', '/guides');
export default async function Guides() {
  const items = await guides();
  return <div className="shell page narrow"><PageIntro meta={site.demo ? 'FIELD NOTES / DEMO' : 'FIELD NOTES'} title="Creative coding guides."/>
    <div className="stack">{items.length ? items.map(guide => <Link key={guide.slug} href={'/guides/'+guide.slug} className="panel list-card"><h2>{guide.title}</h2><p>{guide.description}</p></Link>) : <p className="panel">Guides will appear as they’re published.</p>}</div>
  </div>;
}
