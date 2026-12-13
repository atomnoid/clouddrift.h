import Image from 'next/image';
import Link from 'next/link';
import { ArrowDown, ArrowUpRight } from 'lucide-react';
import { BundleFeatures, BuyLink, FAQ } from '@/components/archive';
import { ProjectShowcase } from '@/components/project-showcase';
import { Structured } from '@/components/structured';
import { projects } from '@/lib/content';
import { metadata as pageMetadata } from '@/lib/metadata';
import { showcaseProjects } from '@/lib/showcase';
import { offers, site } from '@/lib/site';

const description = 'Explore creative coding projects and get the source files, setup notes, and future releases in one downloadable bundle.';

export const revalidate = 300;
export const metadata = pageMetadata('Creative Coding Projects & Source Code Bundle', description, '/');

export default async function Home() {
  const work = showcaseProjects(await projects());

  return <>
    {site.index && <Structured data={{
      '@context': 'https://schema.org', '@type': 'WebSite', name: site.name, url: site.domain, description,
    }}/>}
    <section className="hero" aria-labelledby="home-title">
      <div className="shell hero-inner">
        <div className="hero-art" aria-hidden="true">
          <Image src="/art/bronze-knot.webp" alt="" fill preload sizes="(max-width: 760px) 100vw, (max-width: 1350px) 84vw, 1170px"/>
        </div>
        <div className="hero-copy">
          <p className="eyebrow hero-kicker">Creative Coding Bundle</p>
          <h1 id="home-title">Creative code.<br/>Yours to build on.</h1>
          <p className="hero-description">Get the source code behind experimental web visuals. Run the projects, see how they work, and make them your own.</p>
          <div className="hero-actions">
            <BuyLink label="Get the Bundle"/>
            <a className="button button-glass" href="#showcase">Preview projects <ArrowDown size={17}/></a>
          </div>
          <p className="hero-price">{offers.india.price} in India <span aria-hidden="true">·</span> {offers.international.price} elsewhere <span aria-hidden="true">·</span> Pay once</p>
        </div>
      </div>
    </section>

    <div className="shell">
      <ProjectShowcase projects={work}/>

      <section className="section panel offer-panel" aria-labelledby="offer-title">
        <div>
          <p className="eyebrow">What you get</p>
          <h2 id="offer-title">Open the files.<br/>Make them yours.</h2>
          <p>Download the complete creative coding bundle as one ZIP. Pay once and grab future releases from your library.</p>
          <BuyLink/>
        </div>
        <BundleFeatures/>
      </section>

      <FAQ/>
      <div className="section closing-offer">
        <h2>Ready to start building?</h2>
        <BuyLink/>
      </div>
      <div className="section archive-links">
        <Link href="/guides">Read the creative coding guides <ArrowUpRight size={16}/></Link>
        <Link href="/changelog">See what’s new in the bundle <ArrowUpRight size={16}/></Link>
      </div>
    </div>
  </>;
}
