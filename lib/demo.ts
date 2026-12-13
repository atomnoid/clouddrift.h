import type { Guide, Project, Release } from './models';

export const demoProjects: Project[] = [
  {
    id: 'orbital-glass', slug: 'orbital-glass', title: 'Orbital Glass',
    description: 'A liquid-glass sphere suspended in a system of chrome rings.',
    breakdown: 'Trace each camera ray against the signed distance to a sphere and three tilted tori. Approximate the surface normal by sampling the distance on either side of the hit point. Use the reflection vector to place thin light bands on the chrome and boost the glass rim at grazing angles.',
    tags: ['Ray marching', 'NumPy'], image_url: '/art/orbital-glass.webp',
    alt: 'An icy blue sphere surrounded by bright tilted rings on a dark technical grid',
  },
  {
    id: 'tidal-mesh', slug: 'tidal-mesh', title: 'Tidal Mesh',
    description: 'A displaced surface caught between a ripple and a fold.',
    breakdown: 'Build a thin annular surface in polar coordinates. Displace its height with a radial wave and a three-lobed angular wave. Shade every point by its reflection direction, then use a second radial sinusoid to expose the flow of the surface.',
    tags: ['Procedural geometry', 'NumPy'], image_url: '/art/tidal-mesh.webp',
    alt: 'A ribbon-like blue surface with flowing ridges and sharp aqua reflections',
  },
  {
    id: 'chroma-loop', slug: 'chroma-loop', title: 'Chroma Loop',
    description: 'A magenta loop warped through three repeating bends.',
    breakdown: 'Start with the distance field of a torus. Modulate its major radius and depth with a three-cycle waveform. Orient a smaller ring separately, then combine the two fields with a minimum operator.',
    tags: ['Distance fields', 'NumPy'], image_url: '/art/chroma-loop.webp',
    alt: 'A glossy purple and pink loop with three soft bends floating over a dark grid',
  },
  {
    id: 'ghost-frequency', slug: 'ghost-frequency', title: 'Ghost Frequency',
    description: 'A rippled sphere cut open through its center.',
    breakdown: 'Subtract a diagonal slab from a rippled distance field. Keep a narrow band around the sphere’s surface to create a shell. A separate thin torus makes the motion legible against the dark background.',
    tags: ['Distance fields', 'NumPy'], image_url: '/art/ghost-frequency.webp',
    alt: 'A split green shell with a slim lime orbit against a dark grid',
  },
].map((project, i) => ({ ...project, demo_key: project.id, source_included: true, published_at: `2026-12-0${9-i}T12:00:00Z`, reel_url: null, video_url: null, first_release_id: 'demo-release' }));

export const demoRelease: Release = {
  id: 'demo-release', version: '0.1.0', notes: 'Sample archive with four procedural image studies.',
  size: 0, published_at: '2026-12-09T12:00:00Z', project_ids: demoProjects.map(project => project.id),
};

export const demoGuides: Guide[] = [{
  slug: 'build-a-torus-distance-field', title: 'Build a torus distance field',
  description: 'Use two distances to describe a ring in a ray-marched scene.',
  steps: [
    'Use Math.hypot(x, z) to measure how far the sample is from the vertical axis.',
    'Subtract the major radius to move the origin of this two-dimensional cross-section onto the ring.',
    'Use Math.hypot again with the vertical coordinate, then subtract the tube radius. A negative result is inside the tube.',
    'Paste the example into a browser console. The first point lies on the outer surface and gives approximately zero. The second lies on the tube’s centerline and gives −0.2.',
  ],
  example: 'function torus(x, y, z, radius, tube) {\n  return Math.hypot(Math.hypot(x, z) - radius, y) - tube;\n}\n\nconsole.log(torus(1.2, 0, 0, 1, 0.2));\nconsole.log(torus(1, 0, 0, 1, 0.2));',
  project_slug: 'orbital-glass', published_at: '2026-12-09T12:00:00Z',
}];
