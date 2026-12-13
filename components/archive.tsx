import Image from 'next/image';
import Link from 'next/link';
import { Aperture, ArrowUpRight, BookOpen, ChevronRight, Folder, Instagram, Layers3 } from 'lucide-react';
import type { Project } from '@/lib/models';
import { site } from '@/lib/site';

export function Mark() {
  return <span className="mark" aria-hidden="true"><Aperture size={21} strokeWidth={1.65}/></span>;
}

export function Header() {
  return <header className="site-header"><div className="shell header-inner">
    <Link className="wordmark" href="/"><Mark/><span>{site.name}</span></Link>
    <nav aria-label="Main navigation" className="main-nav">
      <Link href="/work">Projects</Link><Link href="/guides">Guides</Link><Link href="/changelog">Changelog</Link><Link href="/library">My Library</Link>
    </nav>
    <Link href="/bundle" className="button button-primary header-buy">Get the bundle <ArrowUpRight size={16}/></Link>
  </div></header>;
}

export function Footer() {
  return <footer className="site-footer"><div className="shell footer-inner">
    <Link className="wordmark" href="/"><Mark/><span>{site.name}</span></Link>
    <nav aria-label="Footer"><Link href="/about">About</Link><Link href="/support">Support</Link><Link href="/license">License</Link><Link href="/refunds">Refunds</Link><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link>
    {site.instagram && <a href={'https://www.instagram.com/'+encodeURIComponent(site.instagram)+'/'} aria-label="Instagram"><Instagram size={16}/></a>}</nav>
  </div></footer>;
}

export function ProjectCard({ project }: { project: Project }) {
  return <article className="project-card">
    <Link href={'/work/'+project.slug} className="card-art" aria-label={project.title}>
      <Image src={project.image_url} alt={project.alt} fill sizes="(max-width: 650px) 93vw, (max-width: 940px) 46vw, 31vw"/>
      <span className="art-expand" aria-hidden="true"><ChevronRight size={17}/></span>
    </Link>
    <div className="card-copy"><h3><Link href={'/work/'+project.slug}>{project.title}</Link></h3>
    <p>{project.description}</p><div className="card-bottom"><Tags tags={project.tags}/>{project.reel_url && <a className="text-link" href={project.reel_url}>Watch Reel</a>}</div></div>
  </article>;
}

export function Tags({ tags }: { tags: string[] }) {
  return <ul className="tags" aria-label="Tools and techniques">{tags.map(tag => <li key={tag}>{tag}</li>)}</ul>;
}

export function BuyLink({ label = 'Get the Source Bundle' }: { label?: string }) {
  return <Link className="button button-primary" href="/bundle">{label} <ArrowUpRight size={19}/></Link>;
}

export function BundleFeatures() {
  return <ul className="feature-list">
    <li><Folder size={19}/><div><strong>Full project folders</strong><span>Source files, setup notes, and an index to navigate the archive.</span></div></li>
    <li><Layers3 size={19}/><div><strong>Every future release</strong><span>Sign in to your library to download the latest complete ZIP.</span></div></li>
    <li><BookOpen size={19}/><div><strong>Read, run, and explore</strong><span>Find the tools and dependency versions in each project’s setup notes.</span></div></li>
  </ul>;
}

export function FAQ() {
  return <section className="section faq-section" aria-labelledby="faq"><h2 id="faq">Bundle questions</h2>
    <div className="faq">{[
      ['What do I get?', 'You receive one complete ZIP containing the source folders, an index, and the setup notes for each included design.'],
      ['How do updates work?', 'Sign in with the email you verified before checkout. Open your library and download the latest release whenever you want.'],
      ['What tools do I need?', 'Check the tags on each project and the setup instructions in its folder. Browser projects may include plain HTML, CSS, and JavaScript, or specify their own dependencies.'],
      ['Can I use the code in client work?', <>Review the <Link href="/license">bundle license</Link> for commercial use, reuse, and redistribution terms.</>],
      ['I paid with a different email. Can I recover access?', <>Sign in with the verified account you used at checkout. If you need help finding it, <Link href="/support">contact support</Link> with your order reference.</>],
    ].map(([question, answer], index) => <details key={index}><summary>{question}</summary><p>{answer}</p></details>)}</div>
  </section>;
}

export function PageIntro({ meta, title, children }: { meta: string; title: string; children?: React.ReactNode }) {
  return <div className="page-intro"><p className="eyebrow">{meta}</p><h1>{title}</h1>{children && <div className="intro-copy">{children}</div>}</div>;
}
