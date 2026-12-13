import Link from 'next/link';
import { notFound } from 'next/navigation';
import { BuyLink, PageIntro } from '@/components/archive';
import { Breadcrumbs } from '@/components/structured';
import { guides, projects } from '@/lib/content';
import { metadata } from '@/lib/metadata';
import { site } from '@/lib/site';
type Props = { params: Promise<{ slug: string }> };
export const revalidate = 300;
export async function generateStaticParams() { return (await guides()).map(({ slug }) => ({ slug })); }
export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const guide = (await guides()).find(item => item.slug === slug);
  if (!guide) notFound();
  return metadata(guide.title, guide.description, '/guides/'+slug);
}
export default async function GuidePage({ params }: Props) {
  const { slug } = await params;
  const [items, work] = await Promise.all([guides(), projects()]);
  const guide = items.find(item => item.slug === slug);
  if (!guide) notFound();
  const related = work.find(project => project.slug === guide.project_slug);
  return <div className="shell page narrow"><Breadcrumbs items={[[ 'Guides', '/guides' ], [guide.title, '/guides/'+slug]]}/><Link className="text-link" href="/guides">All guides</Link>
    <PageIntro meta={site.demo ? 'DEMO GUIDE' : 'GUIDE'} title={guide.title}>{guide.description}</PageIntro>
    <div className="panel prose"><ol>{guide.steps.map((step,index) => <li key={index}>{step}</li>)}</ol>
      {guide.example && <pre><code>{guide.example}</code></pre>}
      {related && <p>Related project <Link href={'/work/'+related.slug}>{related.title}</Link></p>}{related?.source_included && <div><BuyLink/></div>}
    </div>
  </div>;
}
