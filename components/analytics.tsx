'use client';
import { usePathname } from 'next/navigation';
import { useEffect } from 'react';

function code(value: string | null) {
  return value && /^[a-z0-9][a-z0-9_-]{0,47}$/i.test(value) ? value : undefined;
}

export function attribution() {
  const query = new URLSearchParams(location.search);
  const hostname = document.referrer ? new URL(document.referrer).hostname : '';
  const source = code(query.get('utm_source')) || (/^(.+\.)?instagram\.com$/.test(hostname) ? 'instagram' : undefined);
  const campaign = code(query.get('utm_campaign'));
  try {
    if (source) {
      sessionStorage.setItem('archive-source',source);
      if (campaign) sessionStorage.setItem('archive-campaign',campaign);
      else sessionStorage.removeItem('archive-campaign');
    }
    return { source: source || code(sessionStorage.getItem('archive-source')), campaign: campaign || code(sessionStorage.getItem('archive-campaign')) };
  } catch { return { source, campaign }; }
}

function track(event: string, data: Record<string, string | number> = {}) {
  if (navigator.doNotTrack === '1' || !navigator.sendBeacon) return;
  navigator.sendBeacon('/api/analytics',JSON.stringify({ event,...data,...attribution() }));
}

export function Analytics() {
  const path = usePathname();
  useEffect(() => {
    if (!['/', '/bundle'].includes(path) && !path.startsWith('/work/')) return;
    const source = attribution().source;
    if (source === 'instagram') {
      try {
        if (!sessionStorage.getItem('archive-reel-counted')) {
          track('reel_referral',{ path });
          sessionStorage.setItem('archive-reel-counted','1');
        }
      } catch { track('reel_referral',{ path }); }
    }
    if (path.startsWith('/work/')) track('project_view', { path });
    let active = true;
    void import('web-vitals').then(({ onCLS, onINP, onLCP }) => {
      if (!active) return;
      const report = ({ name, value }: { name: string; value: number }) => {
        if (active) track('web_vital', { path, metric: name, value, device: matchMedia('(max-width: 760px)').matches ? 'mobile' : 'desktop' });
      };
      onCLS(report); onINP(report); onLCP(report);
    });
    return () => { active = false; };
  }, [path]);
  return null;
}
