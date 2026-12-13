import { PageIntro, ProjectCard } from '@/components/archive';
import { projects } from '@/lib/content';
import { metadata as pageMetadata } from '@/lib/metadata';
import { site } from '@/lib/site';

export const revalidate = 300;
export const metadata = pageMetadata('Creative coding projects', 'Browse procedural visuals, experimental interfaces, and the techniques behind them.', '/work');
export default async function Work() {
  const work = await projects();
  return <div className="shell page"><PageIntro meta={site.demo ? 'PROJECT GALLERY / DEMO' : 'PROJECT GALLERY'} title="Explore the projects.">Preview the artwork and see how each design was made.</PageIntro>
    {work.length ? <div className="project-grid">{work.map(project => <ProjectCard key={project.id} project={project}/>)}</div> : <p className="panel">The first designs are being prepared for the archive.</p>}
  </div>;
}
