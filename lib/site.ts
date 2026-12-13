export const site = {
  name: process.env.NEXT_PUBLIC_ARCHIVE_NAME || 'Source Archive',
  creator: process.env.CREATOR_NAME || 'the creator',
  domain: new URL(process.env.SITE_URL || 'http://localhost:3000').origin,
  instagram: (process.env.INSTAGRAM_HANDLE || '').replace(/^@/, ''),
  support: process.env.SUPPORT_EMAIL || '',
  demo: process.env.ARCHIVE_DEMO ? process.env.ARCHIVE_DEMO === '1' : (!process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.INDEX_SITE !== '1'),
  index: process.env.INDEX_SITE === '1' && Boolean(process.env.SITE_URL && process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY) && process.env.ARCHIVE_DEMO !== '1',
};

export const promise = 'Pay once. Get the current bundle and the source code from every new design reel as it’s released.';

export const bundleProjectCount = '50+';

export const offers = {
  india: { label: 'India', price: '₹249', currency: 'INR', amount: 24900 },
  international: { label: 'International', price: 'US$9', currency: 'USD', amount: 900 },
} as const;

export type Region = keyof typeof offers;
export const regionFrom = (value?: string | null): Region => value === 'india' ? 'india' : 'international';
export const destination = (value?: string | null) => value === 'checkout' ? 'checkout' : 'library';
export const formatDate = (value: string) => new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(value));
export const formatSize = (bytes: number) => bytes >= 1048576 ? `${(bytes / 1048576).toFixed(1)} MB` : `${Math.ceil(bytes / 1024)} KB`;
