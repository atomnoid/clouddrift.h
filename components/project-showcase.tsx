'use client';

import { useRef, useState, type KeyboardEvent } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { domAnimation, LazyMotion, m, useReducedMotion } from 'framer-motion';
import { ArrowLeft, ArrowRight, ArrowUpRight, Clapperboard, Youtube } from 'lucide-react';
import { bundleProjectCount } from '@/lib/site';
import type { ShowcaseProject } from '@/lib/showcase';

function ProjectSlide({ project }: { project: ShowcaseProject }) {
  const image = <Image src={project.image} alt={project.alt} fill sizes="(max-width: 760px) 86vw, (max-width: 1350px) 45vw, 560px"/>;

  return <>
    {project.projectPath
      ? <Link className="showcase-image" href={project.projectPath} aria-label={`View ${project.title}`}>
          {image}<span className="showcase-open" aria-hidden="true"><ArrowUpRight size={19}/></span>
        </Link>
      : <div className="showcase-image">{image}</div>}
    <div className="showcase-card-footer">
      <div>
        <h3>{project.title}</h3>
        {project.sample && <p className="sample-label">Sample visual</p>}
      </div>
      {(project.reelUrl || project.youtubeUrl) && <div className="showcase-video-links">
        {project.reelUrl && <a href={project.reelUrl} aria-label={`Watch the ${project.title} Instagram Reel`}><Clapperboard size={16}/> Reel <ArrowUpRight size={13}/></a>}
        {project.youtubeUrl && <a href={project.youtubeUrl} aria-label={`Watch ${project.title} on YouTube`}><Youtube size={17}/> YouTube <ArrowUpRight size={13}/></a>}
      </div>}
    </div>
  </>;
}

export function ProjectShowcase({ projects }: { projects: ShowcaseProject[] }) {
  const [active, setActive] = useState(0);
  const track = useRef<HTMLDivElement>(null);
  const destination = useRef<number | null>(null);
  const reducedMotion = useReducedMotion();
  const total = projects.length + 1;
  const titles = [...projects.map(project => project.title), 'Creative Coding Bundle'];

  function goTo(index: number) {
    const rail = track.current;
    const target = Math.max(0, Math.min(total - 1, index));
    const slide = rail?.children.item(target) as HTMLElement | null;
    if (!rail || !slide) return;
    if (Math.abs(rail.scrollLeft - slide.offsetLeft) < 2) {
      destination.current = null;
      setActive(target);
      return;
    }
    destination.current = target;
    rail.scrollTo({ left: slide.offsetLeft, behavior: reducedMotion ? 'instant' : 'smooth' });
  }

  function move(step: number) {
    goTo((destination.current ?? active) + step);
  }

  function syncScroll() {
    const rail = track.current;
    if (!rail) return;
    let index = 0;
    let closest = Infinity;
    for (const [position, slide] of Array.from(rail.children).entries()) {
      const distance = Math.abs((slide as HTMLElement).offsetLeft - rail.scrollLeft);
      if (distance >= closest) continue;
      closest = distance;
      index = position;
    }
    if (destination.current === index && closest < 2) destination.current = null;
    setActive(index);
  }

  function handleKeys(event: KeyboardEvent<HTMLDivElement>) {
    if (event.target !== event.currentTarget || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    switch (event.key) {
      case 'ArrowLeft': event.preventDefault(); move(-1); break;
      case 'ArrowRight': event.preventDefault(); move(1); break;
      case 'Home': event.preventDefault(); goTo(0); break;
      case 'End': event.preventDefault(); goTo(total - 1); break;
    }
  }

  const resetDestination = () => { destination.current = null; };

  return <LazyMotion features={domAnimation} strict>
    <section id="showcase" className="showcase section" aria-labelledby="showcase-title" aria-roledescription="carousel">
      <div className="showcase-heading">
        <div>
          <h2 id="showcase-title">Project previews</h2>
          <p>See the visuals, then explore the code behind them.</p>
        </div>
        {total > 1 && <div className="showcase-controls">
          <m.button type="button" className="showcase-arrow" aria-label="Previous slide" aria-controls="project-slides" aria-disabled={active === 0} whileTap={reducedMotion ? undefined : { scale: .92 }} onClick={() => move(-1)}><ArrowLeft size={22}/></m.button>
          <m.button type="button" className="showcase-arrow" aria-label="Next slide" aria-controls="project-slides" aria-disabled={active === total - 1} whileTap={reducedMotion ? undefined : { scale: .92 }} onClick={() => move(1)}><ArrowRight size={22}/></m.button>
        </div>}
      </div>

      <div id="project-slides" className="showcase-track" ref={track} tabIndex={total > 1 ? 0 : undefined} aria-label="Project slides"
        onScroll={syncScroll} onScrollEnd={resetDestination} onPointerDown={resetDestination} onWheel={resetDestination} onKeyDown={handleKeys}>
        {projects.map((project, index) => <article key={`${project.image}-${index}`} className="showcase-slide" aria-roledescription="slide" aria-label={`${index + 1} of ${total}`}>
          <ProjectSlide project={project}/>
        </article>)}
        <article className="showcase-slide showcase-bundle" aria-roledescription="slide" aria-label={`${total} of ${total}`}>
          <Link href="/bundle" className="showcase-bundle-link">
            <div className="showcase-bundle-copy">
              <p className="eyebrow">Creative Coding Bundle</p>
              <h3>{bundleProjectCount} projects in the<br className="wide-only"/> Creative Coding Bundle</h3>
              <p>Get the source files, setup notes, and future releases with one purchase.</p>
              <span className="button button-primary">Shop the bundle <ArrowUpRight size={19}/></span>
            </div>
          </Link>
        </article>
      </div>

      <div className="showcase-bottom">
        {total > 1 && <div className="showcase-pagination" aria-label="Choose a slide">
          {titles.map((title, index) => <button type="button" key={index} aria-label={`Slide ${index + 1}: ${title}`} aria-current={active === index ? 'true' : undefined} aria-controls="project-slides" onClick={() => goTo(index)}><span/></button>)}
          <span className="showcase-count" aria-hidden="true">{String(active + 1).padStart(2, '0')} / {String(total).padStart(2, '0')}</span>
          <span className="sr-only" role="status">Slide {active + 1} of {total}, {titles[active]}</span>
        </div>}
        <Link className="showcase-all" href="/work">View all projects <ArrowUpRight size={17}/></Link>
      </div>
    </section>
  </LazyMotion>;
}
