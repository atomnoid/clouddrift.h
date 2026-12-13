import Link from 'next/link';
import Image from 'next/image';
import { notFound } from 'next/navigation';
import { BuyLink, PageIntro, ProjectCard, Tags } from '@/components/archive';
import { Breadcrumbs, Structured } from '@/components/structured';
import { projects, releases } from '@/lib/content';
import { metadata } from '@/lib/metadata';
import { site } from '@/lib/site';

type Props = { params: Promise<{ slug: string }> };
export const revalidate = 300;
export async function generateStaticParams() { return (await projects()).map(({ slug }) => ({ slug })); }
export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const item = (await projects()).find(project => project.slug === slug);
  if (!item) notFound();
  return metadata(item.title+' · Creative coding', item.description, '/work/'+slug, item.image_url, item.alt);
}
export default async function ProjectPage({ params }: Props) {
  const { slug } = await params;
  const [work, { latest }] = await Promise.all([projects(), releases()]);
  const item = work.find(project => project.slug === slug);
  if (!item) notFound();
  const related = work.filter(project => project.id !== item.id).sort((a,b) => b.tags.filter(tag => item.tags.includes(tag)).length - a.tags.filter(tag => item.tags.includes(tag)).length).slice(0,3);
  const included = item.source_included && latest?.project_ids.includes(item.id);
  return <div className="shell page">
    <Breadcrumbs items={[[ 'Projects', '/work' ], [item.title, '/work/'+slug]]}/>
    {site.index && item.video_url && item.published_at && <Structured data={{ '@context': 'https://schema.org', '@type': 'VideoObject', name: item.title, description: item.description, thumbnailUrl: [new URL(item.image_url, site.domain).href], uploadDate: item.published_at, contentUrl: item.video_url }}/>}
    <Link href="/work" className="text-link">All projects</Link>
    <PageIntro meta={site.demo ? 'DEMO PROJECT' : 'PROJECT PREVIEW'} title={item.title}>{item.description}</PageIntro>
    <div className="detail-layout"><div className="stack">
      {item.video_url ? <video className="project-video" controls playsInline preload="none" poster={item.image_url} aria-label={item.alt}><source src={item.video_url}/></video> :
        <div className="project-image"><Image src={item.image_url} alt={item.alt} fill preload sizes="(max-width: 760px) 94vw, 60vw"/></div>}
    </div><div className="panel prose"><h2>How it was made</h2><p>{item.breakdown}</p><Tags tags={item.tags}/>
      {item.reel_url && <a href={item.reel_url} className="text-link">Watch Reel on Instagram</a>}
      {item.demo_key === 'orbital-glass' && <details className="project-excerpt"><summary>View the torus code</summary>
        <pre><code>{'function torus(x, y, z, radius, tube) {\n  const ring = Math.hypot(x, z) - radius;\n  return Math.hypot(ring, y) - tube;\n}'}</code></pre>
        <p><Link href="/guides/build-a-torus-distance-field">Try the torus example</Link></p>
      </details>}
      {included && <><p>{site.demo ? 'Illustrated in the sample bundle index.' : 'The source files are in the current bundle.'}</p><div><BuyLink/></div></>}
    </div></div>
    {related.length > 0 && <section className="section"><h2>Related designs</h2><div className="project-grid" style={{ marginTop: 16 }}>{related.map(project => <ProjectCard key={project.id} project={project}/>)}</div></section>}
  </div>;
}
