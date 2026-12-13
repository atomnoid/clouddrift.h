import Link from 'next/link';
import { Archive, ChevronRight, Code2, Folder, Layers3, Radio } from 'lucide-react';
import { BundleFeatures, BuyLink, FAQ, HeroArt, ProjectCard } from '@/components/archive';
import { projects, releases } from '@/lib/content';
import { metadata as pageMetadata } from '@/lib/metadata';
import { formatDate, formatSize, offers, promise, site } from '@/lib/site';

export const revalidate = 300;
export const metadata = pageMetadata('Creative coding projects & source files', 'Explore browser visuals and experimental interfaces. Get one ZIP of creative coding source files with future releases included.', '/');

export default async function Home() {
  const [work, { latest }] = await Promise.all([projects(), releases()]);
  return <>
    <section className="hero"><div className="shell hero-inner"><div className="hero-copy">
      <div className="eyebrow hero-status"><i className="led"/> THE CREATIVE CODING ARCHIVE {site.demo && <span className="demo">DEMO</span>}</div>
      <h1>Creative code.<br/><span>Yours to run.</span></h1>
      <p className="hero-description">Experimental interfaces, procedural visuals, and the source files behind them. Take a look around, then make something of your own.</p>
      <div className="hero-actions"><BuyLink/><Link className="button button-glass" href="/work"><Layers3 size={17}/> Explore the Projects</Link></div>
      <p className="hero-promise">{promise}</p>
      <div className="hero-price"><span>{offers.india.price} <small>INR</small></span><span className="price-divider"/><span>{offers.international.price} <small>USD</small></span><span className="price-divider"/><span className="payment-note">ONE-TIME PURCHASE</span></div>
    </div><HeroArt project={work[0]}/></div></section>
    <div className="shell">
      <section className="section project-section">
        <div className="section-head"><div><p className="eyebrow"><Code2 size={17}/> THE WORK</p><h2>Latest experiments</h2><p>{site.demo ? 'Sample visuals from the local archive.' : 'A closer look at the designs from the reels.'}</p></div><Link className="button button-glass" href="/work">View all projects <ChevronRight size={17}/></Link></div>
        {work.length ? <div className="project-grid">{(work.length > 3 ? work.slice(1, 4) : work.slice(0, 3)).map(project => <ProjectCard key={project.id} project={project}/>)}</div> : <p className="panel">Published projects will appear here.</p>}
      </section>
      <section className="section offer-panel panel"><div><p className="eyebrow"><Archive size={16}/> SOURCE FILES</p><h2>One ZIP. More with every release.</h2><p>{promise}</p><BuyLink/></div><BundleFeatures/></section>
      <section className="section release-strip panel"><span className="section-icon"><Radio size={25}/></span><div><p className="eyebrow">LATEST RELEASE</p><h2>{latest ? (site.demo ? 'Sample ' : '')+'v'+latest.version : 'Release pending'}</h2><p>{latest ? [formatDate(latest.published_at), latest.size ? formatSize(latest.size) : 'Demo preview'].join(' · ') : 'Release notes will appear when the first ZIP is published.'}</p></div><Link className="button button-glass" href="/changelog">View changelog <ChevronRight size={17}/></Link></section>
      <section className="section intro-block"><p className="eyebrow"><Folder size={16}/> ABOUT THE ARCHIVE</p><h2>From the reel to the code.</h2><p>{site.name} is {site.creator === 'the creator' ? 'a creative coder’s' : site.creator+'’s'} home for browser experiments, technique notes, and downloadable source.</p><Link className="text-link" href="/about">About the creator</Link></section>
      <FAQ/>
    </div>
  </>;
}
