import Link from 'next/link';
import { PageIntro } from '@/components/archive';
export default function NotFound() {
  return <div className="shell page narrow"><PageIntro meta="PAGE UNAVAILABLE" title="This page is missing."/><Link className="button button-glass" href="/work">Explore the Projects</Link></div>;
}
