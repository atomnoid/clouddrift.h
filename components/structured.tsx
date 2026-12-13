import { site } from '@/lib/site';
export function Structured({ data }: { data: object }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }}/>;
}
export function Breadcrumbs({ items }: { items: [string, string][] }) {
  if (!site.index) return null;
  return <Structured data={{ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
    [site.name, '/'], ...items,
  ].map(([name, path], index) => ({ '@type': 'ListItem', position: index+1, name, item: new URL(path, site.domain).href })) }}/>;
}
