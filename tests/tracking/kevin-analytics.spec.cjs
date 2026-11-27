// Local test of assets/kevin-analytics.js in a static HTML harness (no store, no network).
// Run: NODE_PATH=/path/to/node_modules npx playwright test -c tests/tracking/playwright.tracking.config.cjs
const { test, expect } = require('@playwright/test');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..', '..');
const MODULE = fs.readFileSync(path.join(ROOT, 'assets', 'kevin-analytics.js'), 'utf8');
const EVENTS = JSON.parse(fs.readFileSync(path.join(ROOT, 'docs', 'tracking', 'events.json'), 'utf8'));
const ORIGIN = 'http://kevin.test';

function harness({ consent = false, publishLate = false, queued = '' } = {}) {
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8">
<script>
  window.__published = [];
  window.__consent = ${consent ? 'true' : 'false'};
  window.themeLocale = 'fr';
  window.lurafiLocalization = { country: 'CH', currency: 'CHF', language: 'fr' };
  window.Shopify = { customerPrivacy: { analyticsProcessingAllowed: function () { return window.__consent; } } };
  function __addPublisher() { window.Shopify.analytics = { publish: function (n, p) { window.__published.push({ name: n, payload: p }); } }; }
  ${publishLate ? 'setTimeout(__addPublisher, 600);' : '__addPublisher();'}
  window.KevinAnalytics=window.KevinAnalytics||{q:[],track:function(n,p){window.KevinAnalytics.q.push([n,p]);return true}};
  ${queued}
</script>
<script src="/kevin-analytics.js" defer></script>
</head><body style="margin:0">
<header data-kevin-location="header">
  <a id="cta" href="/pages/configure?plan=buy" data-kevin-event="cta_click" data-kevin-label="header_get_kevin">Get</a>
  <a id="nav" href="#pricing" data-kevin-event="nav_click" data-kevin-label="pricing" data-kevin-location="mobile_menu">Pricing</a>
  <button id="bad" data-kevin-event="checkout_clicked" data-kevin-label="x">bad</button>
  <button id="plain">plain</button>
</header>
<details id="faq1" data-kevin-faq data-kevin-label="q1"><summary id="faq1s">Q1</summary><p>A1</p></details>
<details id="other"><summary id="others">Other</summary><p>x</p></details>
<div style="height:4000px"></div>
<div id="press" data-kevin-press style="height:200px">press</div>
<div style="height:400px"></div>
</body></html>`;
}

async function open(page, opts = {}, query = '') {
  await page.route(`${ORIGIN}/**`, async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname === '/kevin-analytics.js') return route.fulfill({ contentType: 'application/javascript', body: MODULE });
    if (url.pathname === '/favicon.ico') return route.fulfill({ status: 404, body: '' });
    return route.fulfill({ contentType: 'text/html', body: harness(page.__opts || opts) });
  });
  page.__opts = opts;
  await page.goto(`${ORIGIN}/pages/test${query}`);
  await page.waitForFunction(() => window.KevinAnalytics && window.KevinAnalytics.ready);
}
const published = (page) => page.evaluate(() => window.__published);
const named = async (page, name) => (await published(page)).filter((e) => e.name === name);

test.describe('kevin-analytics.js', () => {
  test('events.json and the list embedded in the module are in sync', async () => {
    const { inSync, compactList, readEmbedded } = await import(path.join(ROOT, 'scripts', 'tracking', 'build-events.mjs'));
    expect(inSync()).toBe(true);
    expect(readEmbedded(MODULE)).toEqual(compactList(EVENTS));
    const names = EVENTS.events.map((e) => e.name);
    expect(names).not.toContain('kevin_scroll_depth_90');
    const video = Object.fromEntries(EVENTS.events.filter((e) => e.name.startsWith('kevin_video_')).map((e) => [e.name, e.ga4_name]));
    expect(video).toMatchObject({ kevin_video_start: 'video_start', kevin_video_progress: 'video_progress', kevin_video_complete: 'video_complete', kevin_video_cta_click: 'video_cta_click' });
  });

  test('every data-kevin-event in the theme is declarative and has a label', async () => {
    const declarative = new Set(EVENTS.events.filter((e) => e.declarative).map((e) => e.name.replace(/^kevin_/, '')));
    let count = 0;
    for (const dir of ['sections', 'snippets', 'layout', 'blocks', 'templates']) {
      const full = path.join(ROOT, dir);
      if (!fs.existsSync(full)) continue;
      for (const file of fs.readdirSync(full).filter((f) => f.endsWith('.liquid'))) {
        const src = fs.readFileSync(path.join(full, file), 'utf8');
        for (const m of src.matchAll(/<[a-z]+\b[^>]*data-kevin-event="([^"]+)"[^>]*>/g)) {
          count++;
          expect(declarative.has(m[1]), `${file}: ${m[1]}`).toBe(true);
          expect(m[0], `${file}: label missing`).toMatch(/data-kevin-label="[^"]+"/);
        }
      }
    }
    expect(count).toBeGreaterThan(30);
  });

  test('unknown names are rejected with a warning and not published', async ({ page }) => {
    const warnings = [];
    page.on('console', (m) => { if (m.type() === 'warning') warnings.push(m.text()); });
    await open(page);
    const ok = await page.evaluate(() => window.KevinAnalytics.track('kevin_made_up', { a: 1 }));
    expect(ok).toBe(false);
    await page.waitForTimeout(300);
    expect((await published(page)).filter((e) => e.name === 'kevin_made_up')).toHaveLength(0);
    expect(warnings.join('\n')).toContain('kevin_made_up');
  });

  test('common fields, legacy option and unknown field dropping', async ({ page }) => {
    await open(page);
    await page.evaluate(() => {
      window.KevinAnalytics.track('kevin_colour_selected', { colour: 'red', viewer: 'home', source: 'swatch', secret: 'x' });
      window.KevinAnalytics.track('kevin_3d_opened', { viewer: 'home', source: 'load_button' });
    });
    const [colour] = await named(page, 'kevin_colour_selected');
    expect(colour.payload).toMatchObject({ page_path: '/pages/test', page_language: 'fr', market: 'CH', device_class: 'desktop', new_or_returning: 'unknown', colour: 'red', option: 'red' });
    expect(colour.payload).not.toHaveProperty('secret');
    const [opened] = await named(page, 'kevin_3d_opened');
    expect(opened.payload.option).toBe('3d');
    expect(opened.payload.option.length).toBeLessThanOrEqual(60);
  });

  test('UTMs and click ids are added and kept for the session when consent is given', async ({ page }) => {
    await open(page, { consent: true }, '?utm_source=google&utm_medium=cpc&utm_campaign=fr_kevin&gclid=abc123');
    await page.evaluate(() => window.KevinAnalytics.track('kevin_faq_opened', { question: 'q9' }));
    let [ev] = await named(page, 'kevin_faq_opened');
    expect(ev.payload).toMatchObject({ utm_source: 'google', utm_medium: 'cpc', utm_campaign: 'fr_kevin', gclid: 'abc123' });
    expect(ev.payload).not.toHaveProperty('fbclid');
    await page.goto(`${ORIGIN}/pages/second`);
    await page.waitForFunction(() => window.KevinAnalytics && window.KevinAnalytics.ready);
    await page.evaluate(() => window.KevinAnalytics.track('kevin_faq_opened', { question: 'q9' }));
    [ev] = await named(page, 'kevin_faq_opened');
    expect(ev.payload).toMatchObject({ page_path: '/pages/second', utm_source: 'google', gclid: 'abc123' });
  });

  test('consent gating: nothing stored and new_or_returning unknown without consent', async ({ page }) => {
    await open(page, { consent: false }, '?utm_source=google');
    await page.evaluate(() => window.KevinAnalytics.track('kevin_faq_opened', { question: 'q1' }));
    const [ev] = await named(page, 'kevin_faq_opened');
    expect(ev.payload.new_or_returning).toBe('unknown');
    expect(ev.payload.utm_source).toBe('google');
    const stored = await page.evaluate(() => ({ local: Object.keys(localStorage), session: Object.keys(sessionStorage), cookie: document.cookie }));
    expect(stored).toEqual({ local: [], session: [], cookie: '' });
    // Second page without consent: the UTM was not stored, so it is gone.
    await page.goto(`${ORIGIN}/pages/second`);
    await page.waitForFunction(() => window.KevinAnalytics && window.KevinAnalytics.ready);
    await page.evaluate(() => window.KevinAnalytics.track('kevin_faq_opened', { question: 'q1' }));
    const [ev2] = await named(page, 'kevin_faq_opened');
    expect(ev2.payload).not.toHaveProperty('utm_source');
  });

  test('consent given later: visitor becomes new, then returning in a later session', async ({ page }) => {
    await open(page, { consent: false }, '?utm_source=meta');
    await page.evaluate(() => {
      window.__consent = true;
      document.dispatchEvent(new CustomEvent('visitorConsentCollected', { detail: { analyticsAllowed: true } }));
      window.KevinAnalytics.track('kevin_faq_opened', { question: 'q1' });
    });
    const [ev] = await named(page, 'kevin_faq_opened');
    expect(ev.payload.new_or_returning).toBe('new');
    const stored = await page.evaluate(() => ({ first: localStorage.getItem('kevin_first_seen'), attrib: sessionStorage.getItem('kevin_attrib') }));
    expect(stored.first).toBeTruthy();
    expect(JSON.parse(stored.attrib)).toEqual({ utm_source: 'meta' });
    // New browser session (sessionStorage cleared, localStorage kept): returning.
    page.__opts = { consent: true };
    await page.evaluate(() => sessionStorage.clear());
    await page.reload();
    await page.waitForFunction(() => window.KevinAnalytics && window.KevinAnalytics.ready);
    await page.evaluate(() => window.KevinAnalytics.track('kevin_faq_opened', { question: 'q2' }));
    const [ev2] = await named(page, 'kevin_faq_opened');
    expect(ev2.payload.new_or_returning).toBe('returning');
  });

  test('consent already given but privacy API ready only after load: picked up lazily', async ({ page }) => {
    await open(page, { consent: false });
    await page.evaluate(() => { window.__consent = true; window.KevinAnalytics.track('kevin_faq_opened', { question: 'q3' }); });
    const [ev] = await named(page, 'kevin_faq_opened');
    expect(ev.payload.new_or_returning).toBe('new');
    expect(await page.evaluate(() => sessionStorage.getItem('kevin_visit'))).toBe('new');
  });

  test('calls queued before the module loads are published, also when Shopify.analytics arrives late', async ({ page }) => {
    await open(page, { publishLate: true, queued: "window.KevinAnalytics.track('kevin_configurator_view', { plan: 'buy' });" });
    await expect.poll(async () => (await named(page, 'kevin_configurator_view')).length, { timeout: 5000 }).toBe(1);
    const [ev] = await named(page, 'kevin_configurator_view');
    expect(ev.payload).toMatchObject({ plan: 'buy', option: 'buy', page_path: '/pages/test', market: 'CH' });
  });

  test('declarative clicks publish once with label, location and target', async ({ page }) => {
    await open(page);
    await page.evaluate(() => document.addEventListener('click', (e) => e.preventDefault()));
    await page.click('#cta');
    await page.click('#nav');
    await page.click('#bad');
    await page.click('#plain');
    const cta = await named(page, 'kevin_cta_click');
    expect(cta).toHaveLength(1);
    expect(cta[0].payload).toMatchObject({ label: 'header_get_kevin', location: 'header', target: '/pages/configure' });
    const nav = await named(page, 'kevin_nav_click');
    expect(nav).toHaveLength(1);
    expect(nav[0].payload).toMatchObject({ label: 'pricing', location: 'mobile_menu', target: '/pages/test#pricing' });
    expect(await named(page, 'kevin_checkout_clicked')).toHaveLength(0);
  });

  test('FAQ open publishes kevin_faq_opened with the question key; closing and other details do not', async ({ page }) => {
    await open(page);
    await page.click('#faq1s');
    await page.click('#others');
    await expect.poll(async () => (await named(page, 'kevin_faq_opened')).length).toBe(1);
    await page.click('#faq1s');
    await page.waitForTimeout(200);
    const faq = await named(page, 'kevin_faq_opened');
    expect(faq).toHaveLength(1);
    expect(faq[0].payload.question).toBe('q1');
  });

  test('scroll depth 25/50/75 once each, never 90; press strip seen once', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await open(page);
    expect(await named(page, 'kevin_scroll_depth')).toHaveLength(0);
    await page.evaluate(() => window.scrollTo(0, 800));
    await expect.poll(async () => (await named(page, 'kevin_scroll_depth')).map((e) => e.payload.percent)).toEqual([25]);
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await expect.poll(async () => (await named(page, 'kevin_scroll_depth')).map((e) => e.payload.percent)).toEqual([25, 50, 75]);
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await page.waitForTimeout(300);
    expect((await named(page, 'kevin_scroll_depth')).map((e) => e.payload.percent)).toEqual([25, 50, 75]);
    expect(await named(page, 'kevin_press_logo_seen')).toHaveLength(1);
  });
});
