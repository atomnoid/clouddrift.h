import Link from 'next/link';
import { BundleFeatures, PageIntro, Tags } from '@/components/archive';
import { RegionPanel } from '@/components/region-panel';
import { Breadcrumbs, Structured } from '@/components/structured';
import { projects, releases } from '@/lib/content';
import { metadata as pageMetadata } from '@/lib/metadata';
import { checkoutReady } from '@/lib/payments';
import { bundleProjectCount, formatDate, formatSize, offers, site, type Region } from '@/lib/site';

const description = 'Get creative coding source files, project setup notes, and future releases in one downloadable ZIP. Pay once and download from your library.';
export const metadata = pageMetadata('Creative Coding Bundle and Source Files', description, '/bundle');
export const revalidate = 300;
export default async function Bundle() {
  const [work, { latest }] = await Promise.all([projects(), releases()]);
  const included = work.filter(item => latest?.project_ids.includes(item.id));
  const folderIndex = latest?.folder_index;
  const available = { india: checkoutReady('india', Boolean(latest)), international: checkoutReady('international', Boolean(latest)) };
  const productOffers = (Object.keys(available) as Region[]).filter(region => available[region]).map(region => ({
    '@type': 'Offer', price: offers[region].amount / 100, priceCurrency: offers[region].currency,
    url: site.domain+'/bundle', availability: 'https://schema.org/InStock',
    ...(region === 'india' ? { eligibleRegion: { '@type': 'Country', name: 'IN' } } : {}),
  }));
  return <div className="shell page"><Breadcrumbs items={[[ 'Source Bundle', '/bundle' ]]}/>
    {site.index && process.env.CHECKOUT_MODE === 'live' && productOffers.length > 0 && <Structured data={{ '@context': 'https://schema.org', '@type': 'Product', name: 'Creative Coding Bundle', description, image: site.domain+'/share.png', offers: productOffers }}/>}
    <PageIntro meta={site.demo ? 'Digital download preview' : 'Digital download'} title="Creative Coding Bundle">{site.demo ? description : `Get source files for ${bundleProjectCount} creative coding projects, plus setup notes and future releases. Pay once and download from your library.`}</PageIntro>
    <div className="bundle-layout product-layout"><RegionPanel availability={available} mode={process.env.CHECKOUT_MODE || 'disabled'}/><div className="stack product-contents">
      <div className="panel prose"><h2>What’s inside</h2><BundleFeatures/></div>
      <div className="panel prose"><p className="eyebrow">LATEST RELEASE</p><h2>{latest ? 'v'+latest.version : 'Release pending'}</h2>
      {latest && <><p>{formatDate(latest.published_at)} · {site.demo ? 'Sample index' : formatSize(latest.size)+' · ZIP'}</p><p>{latest.notes}</p></>}
      {included.length > 0 && <><h3>Included work</h3><ul>{included.map(item => <li key={item.id}><Link href={'/work/'+item.slug}>{item.title}</Link></li>)}</ul><Tags tags={[...new Set(included.flatMap(item => item.tags))]}/></>}
      {folderIndex && <><h3>Folder structure</h3><pre>{folderIndex}</pre></>}
      {site.demo && <><h3>Sample folder structure</h3><pre>{'source-archive/\n  INDEX.md\n  orbital-glass/\n    README.md\n    render.py'}</pre></>}
      <Link href="/changelog">Release history</Link></div>
    </div></div>
  </div>;
}
