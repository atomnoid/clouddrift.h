import type { Metadata } from 'next';
import { Header, Footer } from '@/components/archive';
import { Analytics } from '@/components/analytics';
import { site } from '@/lib/site';
import '@fontsource-variable/space-grotesk';
import '@fontsource/ibm-plex-mono/400.css';
import './globals.css';

export const metadata: Metadata = {
  metadataBase: new URL(site.domain),
  title: { default: site.name, template: '%s | '+site.name },
  icons: { icon: '/icon.svg' },
  verification: { google: process.env.GOOGLE_SITE_VERIFICATION },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body><a className="skip-link" href="#main">Skip to content</a><Header/><main id="main">{children}</main><Footer/><Analytics/></body></html>;
}
