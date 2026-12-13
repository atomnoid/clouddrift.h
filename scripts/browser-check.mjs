import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

const base = process.env.ARCHIVE_TEST_URL || 'http://localhost:3000';
const executablePath = process.env.ARCHIVE_BROWSER_PATH || (process.platform === 'win32' ? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe' : undefined);
const browser = await chromium.launch({ executablePath, headless: true });
const require = createRequire(import.meta.url);
const vitals = join(dirname(require.resolve('web-vitals')), 'web-vitals.iife.js');
const dir = 'test-results';
await mkdir(dir,{ recursive: true });

try {
  const desktop = await browser.newPage({ viewport: { width: 1440,height: 980 } });
  const crashes = [];
  desktop.on('pageerror', error => crashes.push(error.message));
  const check = await desktop.goto(base);
  assert.equal(check?.status(),200);
  const homeHtml = await check.text();
  assert.ok(homeHtml.includes('/work/orbital-glass'));
  assert.match(homeHtml, /50\+(?:<!-- -->)? projects in the/);
  assert.match(homeHtml, /Creative Coding Projects &amp; Source Code Bundle/);
  await desktop.locator('.hero-art img').evaluate(image => image.decode());
  await desktop.screenshot({ path: dir+'/desktop-home.png' });
  await desktop.keyboard.press('Tab');
  assert.equal(await desktop.evaluate(() => document.activeElement?.textContent), 'Skip to content');
  await desktop.keyboard.press('Enter');
  assert.equal(new URL(desktop.url()).hash,'#main');
  const showcase = desktop.getByRole('region', { name: 'Project previews' });
  const slide = name => showcase.getByRole('button', { name, exact: true });
  await desktop.getByRole('link',{ name:'Preview projects' }).click();
  assert.equal(new URL(desktop.url()).hash,'#showcase');
  assert.equal(await showcase.locator('.showcase-slide').count(), 8);
  assert.equal(await showcase.locator('.showcase-image img').count(), 7);
  await slide('Next slide').click();
  await showcase.getByRole('status').filter({ hasText: 'Slide 2 of 8, Tidal Mesh' }).waitFor();
  await slide('Previous slide').click();
  await showcase.getByRole('status').filter({ hasText: 'Slide 1 of 8, Orbital Glass' }).waitFor();
  const track = showcase.locator('.showcase-track');
  await track.focus();
  await desktop.keyboard.press('ArrowRight');
  await showcase.getByRole('status').filter({ hasText: 'Slide 2 of 8, Tidal Mesh' }).waitFor();
  await desktop.keyboard.press('End');
  await showcase.getByRole('status').filter({ hasText: 'Slide 8 of 8, Creative Coding Bundle' }).waitFor();
  assert.equal(await slide('Next slide').getAttribute('aria-disabled'), 'true');
  await showcase.getByRole('link', { name: /Shop the bundle/ }).click();
  await desktop.getByRole('heading',{ name:'Creative Coding Bundle', exact:true }).waitFor();
  await desktop.goto(base);
  await desktop.getByRole('link',{ name:'View all projects' }).click();
  await desktop.getByRole('heading',{ name:'Explore the projects.' }).waitFor();
  await desktop.getByRole('link',{ name:'Orbital Glass' }).first().click();
  await desktop.getByRole('heading',{ name:'Orbital Glass',exact:true }).waitFor();
  await desktop.getByRole('link',{ name:'Get the Source Bundle' }).click();
  assert.match(await desktop.locator('.price-big').innerText(), /US\$9\s+USD/);
  await desktop.getByRole('button',{ name:'India',exact:true }).click();
  assert.match(await desktop.locator('.price-big').innerText(), /₹249\s+INR/);
  assert.equal(await desktop.getByRole('button',{ name:'India',exact:true }).getAttribute('aria-pressed'), 'true');
  assert.ok(await desktop.getByText('Checkout is currently closed.',{ exact:true }).isVisible());
  assert.deepEqual(crashes,[]);
  await desktop.close();

  const mobile = await browser.newPage({ viewport: { width: 390,height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
  const metrics = {};
  for (const path of ['/','/work/orbital-glass','/bundle']) {
    await mobile.goto(base+path,{ waitUntil:'networkidle' });
    await mobile.addScriptTag({ path: vitals });
    await mobile.evaluate(() => {
      window.archiveMeasurements = {};
      const capture = metric => { window.archiveMeasurements[metric.name] = metric.value; };
      webVitals.onLCP(capture, { reportAllChanges:true });
      webVitals.onINP(capture, { reportAllChanges:true });
      webVitals.onCLS(capture, { reportAllChanges:true });
    });
    assert.equal(await mobile.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches),true);
    assert.equal(await mobile.evaluate(() => document.documentElement.scrollWidth <= innerWidth),true);
    const target = path === '/bundle' ? mobile.getByRole('button',{ name:'India',exact:true })
      : path === '/' ? mobile.getByRole('button', { name: 'Slide 8: Creative Coding Bundle' }) : mobile.locator('summary').first();
    await target.tap();
    if (path === '/') {
      await mobile.getByRole('status').filter({ hasText: 'Slide 8 of 8, Creative Coding Bundle' }).waitFor();
      await mobile.getByRole('button', { name: 'Slide 1: Orbital Glass' }).tap();
      await mobile.getByRole('status').filter({ hasText: 'Slide 1 of 8, Orbital Glass' }).waitFor();
      const rail = mobile.locator('.showcase-track');
      await rail.scrollIntoViewIfNeeded();
      const bounds = await rail.boundingBox();
      assert.ok(bounds);
      const touch = await mobile.context().newCDPSession(mobile);
      const y = Math.round(bounds.y + bounds.height / 2);
      const x = Math.round(bounds.x + bounds.width * .88);
      await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
      for (let step = 1; step <= 8; step++) {
        await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x - Math.round(step * bounds.width * .09), y }] });
      }
      await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await mobile.getByRole('status').filter({ hasText: /Slide [2-8] of 8/ }).waitFor();
      await touch.detach();
    }
    if (path === '/bundle') assert.match(await mobile.locator('.price-big').innerText(), /₹249\s+INR/);
    await mobile.waitForFunction(() => 'LCP' in window.archiveMeasurements && 'INP' in window.archiveMeasurements);
    await mobile.evaluate(() => {
      Object.defineProperty(document,'visibilityState',{ configurable:true, value:'hidden' });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    metrics[path] = await mobile.evaluate(() => window.archiveMeasurements);
    assert.ok(Object.hasOwn(metrics[path], 'CLS'));
    const filename = path === '/' ? 'mobile-home' : path === '/bundle' ? 'mobile-bundle' : 'mobile-project';
    await mobile.evaluate(() => window.scrollTo(0,0));
    await mobile.screenshot({ path: dir+'/'+filename+'.png' });
  }
  const request = mobile.request;
  for (const path of ['/','/work','/work/orbital-glass','/bundle','/changelog','/guides','/guides/build-a-torus-distance-field','/about','/support','/terms','/privacy','/license','/refunds']) {
    const response = await request.get(base+path);
    assert.equal(response.status(),200,path);
    const html = await response.text();
    assert.ok(html.includes('<h1'),path);
    const canonical = html.match(/rel="canonical" href="([^"]+)"/)?.[1];
    assert.ok(canonical, path);
    assert.equal(new URL(canonical).href,new URL(path,base).href,path);
  }
  const privatePage = await request.get(base+'/library',{ maxRedirects:0 });
  assert.match(privatePage.headers().location,/\/login\?next=library/);
  assert.match(privatePage.headers()['cache-control'],/no-store/);
  const download = await request.get(base+'/api/download');
  assert.equal(download.status(),401);
  assert.match(download.headers()['cache-control'],/no-store/);
  assert.equal((await request.post(base+'/api/checkout',{ headers:{ origin:base },data:{region:'india',requestId:crypto.randomUUID()} })).status(),401);
  assert.equal((await request.post(base+'/api/webhooks/razorpay',{ data:{ event:'payment.captured' } })).status(),400);
  assert.match(await (await request.get(base+'/robots.txt')).text(),/Disallow: \//);
  assert.doesNotMatch(await (await request.get(base+'/sitemap.xml')).text(),/\/library|\/admin|\/checkout/);
  assert.equal((await request.get(base+'/share.png')).status(),200);
  console.log('Desktop and mobile navigation, prices, keyboard focus, reduced motion, metadata and private-route checks passed.');
  console.log(JSON.stringify(metrics,null,2));
} finally {
  await browser.close();
}
