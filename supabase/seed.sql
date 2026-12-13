-- Local and sandbox fixtures only. Production should apply migrations without seed data.
insert into public.projects(slug,title,description,breakdown,tags,image_url,alt,source_included,published_at) values
('orbital-glass','Demo: Orbital Glass','A sphere framed by bright tilted rings.','Ray-march a sphere and three tilted tori. Sample the distance field to approximate the normal.',array['Ray marching','NumPy'],'/art/orbital-glass.webp','A cyan sphere surrounded by chrome rings',true,'2026-12-09'),
('tidal-mesh','Demo: Tidal Mesh','A blue rippled surface.','Combine an angular wave with a radial wave to displace an annular surface.',array['Procedural geometry','NumPy'],'/art/tidal-mesh.webp','Blue rippled material folding over itself',true,'2026-12-08'),
('chroma-loop','Demo: Chroma Loop','A bent loop with magenta reflections.','Modulate the torus radius and depth with a periodic function.',array['Distance fields','NumPy'],'/art/chroma-loop.webp','A purple loop with three soft bends',true,'2026-12-07'),
('ghost-frequency','Demo: Ghost Frequency','A split green shell.','Subtract a diagonal slab from the distance field of a thin sphere.',array['Distance fields','NumPy'],'/art/ghost-frequency.webp','A green shell with a thin orbit',true,'2026-12-06')
on conflict (slug) do nothing;

insert into public.guides(slug,title,description,steps,example,project_slug,published_at) values
('build-a-torus-distance-field','Demo: Build a torus distance field','Describe a ring with two distances.',
array['Measure distance to the vertical axis.','Subtract the major radius.','Measure the resulting cross-section and subtract its tube radius.'],
'const torus = (x, y, z, r, t) => Math.hypot(Math.hypot(x,z)-r,y)-t;','orbital-glass','2026-12-09')
on conflict (slug) do nothing;
