import type { Project } from './models';
import { site } from './site';

export type ShowcaseProject = {
  title: string;
  image: string;
  alt: string;
  projectPath?: `/work/${string}`;
  reelUrl?: string;
  youtubeUrl?: string;
  sample?: boolean;
};

// Add the creator's featured visuals here in display order. Local images go under public/art/.
const featuredProjects: ShowcaseProject[] = [];

const samplePreviews: ShowcaseProject[] = [
  { title: 'Ribbon Fold', image: '/art/preview-ribbon.webp', alt: 'Fine bronze layers flowing into a deep fold' },
  { title: 'Particle Orbit', image: '/art/preview-particle.webp', alt: 'A sphere made from thousands of tiny bronze particles' },
  { title: 'Prism Form', image: '/art/preview-prism.webp', alt: 'Angular black prisms catching bronze highlights' },
];

export function showcaseProjects(projects: Project[]): ShowcaseProject[] {
  const featuredPaths = new Set(featuredProjects.map(project => project.projectPath));
  const catalog = projects.map((project): ShowcaseProject => ({
    title: project.title,
    image: project.image_url,
    alt: project.alt,
    projectPath: `/work/${project.slug}`,
    reelUrl: project.reel_url || undefined,
    sample: site.demo,
  })).filter(project => !featuredPaths.has(project.projectPath));

  return [
    ...featuredProjects,
    ...catalog,
    ...(site.demo ? samplePreviews.map(project => ({ ...project, sample: true })) : []),
  ].slice(0, 7);
}
