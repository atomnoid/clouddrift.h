import { ImageResponse } from 'next/og';
import { site } from '@/lib/site';
export const dynamic = 'force-static';
export function GET() {
  return new ImageResponse(<div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', width: '100%', height: '100%', padding: 86, background: 'linear-gradient(135deg, #000 48%, #332516 100%)', color: '#fff', borderTop: '10px solid #946D43' }}>
    <span style={{ fontSize: 32 }}>{site.name}</span>
    <span style={{ fontSize: 88, fontWeight: 700, letterSpacing: '-5px', marginTop: 26 }}>Creative Coding Bundle</span>
    <span style={{ fontSize: 38, marginTop: 16 }}>Project source files and future releases</span>
  </div>, { width: 1200, height: 630 });
}
