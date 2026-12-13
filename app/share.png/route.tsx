import { ImageResponse } from 'next/og';
import { site } from '@/lib/site';
export const dynamic = 'force-static';
export function GET() {
  return new ImageResponse(<div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', width: '100%', height: '100%', padding: 86, background: 'linear-gradient(140deg,#09141e,#184354)', color: '#d9fff1', border: '9px solid #426c7a' }}><span style={{ fontSize: 33, color: '#a7e1dc' }}>CREATIVE CODE REPOSITORY</span><span style={{ fontSize: 101, fontWeight: 700 }}>{site.name}</span><span style={{ fontSize: 44 }}>Creative code. Yours to run.</span></div>, { width: 1200, height: 630 });
}
