import type { MetadataRoute } from 'next';
import { site } from '@/lib/site';
export default function robots(): MetadataRoute.Robots {
  return site.index ? { rules: { userAgent: '*', allow: '/', disallow: ['/api/', '/auth/'] }, sitemap: site.domain+'/sitemap.xml' } : { rules: { userAgent: '*', disallow: '/' } };
}
