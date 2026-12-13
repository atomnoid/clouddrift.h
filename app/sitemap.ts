import type { MetadataRoute } from 'next';
import { guides, projects } from '@/lib/content';
import { site } from '@/lib/site';
export const revalidate = 300;
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  if (!site.index) return [];
  const [work, notes] = await Promise.all([projects(), guides()]);
  const fixed = ['/', '/work', '/bundle', '/changelog', '/guides', '/about', '/support', '/terms', '/privacy', '/refunds', '/license'];
  return [
    ...fixed.map(path => ({ url: new URL(path, site.domain).href })),
    ...work.map(item => ({ url: new URL('/work/'+item.slug, site.domain).href, lastModified: item.updated_at || item.published_at || undefined })),
    ...notes.map(item => ({ url: new URL('/guides/'+item.slug, site.domain).href, lastModified: item.updated_at || item.published_at })),
  ];
}
