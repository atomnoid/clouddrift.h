import Link from 'next/link';
import { PageIntro } from '@/components/archive';
import { projects, releases } from '@/lib/content';
import { metadata as pageMetadata } from '@/lib/metadata';
import { formatDate, site } from '@/lib/site';
export const revalidate = 300;
export const metadata = pageMetadata('Bundle changelog', 'See archive release dates, version notes, and new designs.', '/changelog');
export default async function Changelog() {
  const [{ history, latest }, work] = await Promise.all([releases(), projects()]);
  return <div className="shell page narrow"><PageIntro meta={site.demo ? 'RELEASE HISTORY / DEMO' : 'RELEASE HISTORY'} title="Changelog.">New designs and changes to the full source bundle.</PageIntro>
    <div className="stack">{history.length ? history.map(item => <article className="panel prose" key={item.id}>
      <p className="eyebrow">{formatDate(item.published_at)} {item.id === latest?.id ? ' · ACTIVE RELEASE' : ''}</p><h2>v{item.version}</h2><p>{item.notes}</p>
      {work.some(project => project.first_release_id === item.id) && <ul>{work.filter(project => project.first_release_id === item.id).map(project => <li key={project.id}><Link href={'/work/'+project.slug}>{project.title}</Link></li>)}</ul>}
    </article>) : <p className="panel">No release has been published yet.</p>}</div>
  </div>;
}
