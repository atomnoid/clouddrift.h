import type { Metadata } from 'next';
import { site } from './site';

export function metadata(title: string, description: string, path: string, image = '/share.png', alt = site.name): Metadata {
  return {
    title, description, alternates: { canonical: path },
    robots: site.index ? { index: true, follow: true } : { index: false, follow: false },
    openGraph: { title, description, url: path, siteName: site.name, images: [{ url: image, alt }], type: 'website' },
    twitter: { card: 'summary_large_image', title, description, images: [image] },
  };
}

export const privateMetadata: Metadata = { robots: { index: false, follow: false } };
