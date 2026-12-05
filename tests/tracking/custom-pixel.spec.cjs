// Offline test of tracking/custom-pixel.js ("KEVIN to GA4"): runs the pixel source in a fake
// Shopify custom-pixel sandbox (init, api, analytics, document) and checks what reaches gtag.
const { test, expect } = require('@playwright/test');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..', '..');
const SOURCE = fs.readFileSync(path.join(ROOT, 'tracking', 'custom-pixel.js'), 'utf8');
const LIST = JSON.parse(fs.readFileSync(path.join(ROOT, 'docs', 'tracking', 'events.json'), 'utf8'));

function sandbox(privacy, cookies = {}) {
  const subs = {};
  const consentSubs = [];
  const scripts = [];
  const window = { dataLayer: [] };
  const ctx = {
    window,
    init: { customerPrivacy: privacy },
    api: { customerPrivacy: { subscribe: (name, fn) => { if (name === 'visitorConsentCollected') consentSubs.push(fn); } } },
    analytics: { subscribe: (name, fn) => { (subs[name] = subs[name] || []).push(fn); } },
    document: { createElement: () => ({}), head: { appendChild: (el) => scripts.push(el) } },
    browser: { cookie: { get: async (name) => cookies[name] || '' } },
    Date,
  };
  vm.runInNewContext(SOURCE, ctx);
  const calls = () => window.dataLayer.map((a) => Array.from(a));
  const events = () => calls().filter((c) => c[0] === 'event');
  const fire = (name, customData) => (subs[name] || []).forEach((fn) => fn({
    name,
    customData,
    context: { document: { location: { href: 'https://mitipi.eu/pages/configure?plan=buy' }, referrer: 'https://www.google.com/', title: 'Configure KEVIN' } },
  }));
  const consent = (p) => consentSubs.forEach((fn) => fn({ customerPrivacy: p }));
  const flush = () => new Promise((r) => setImmediate(r));
  return { subs, scripts, calls, events, fire, consent, flush };
}

const YES = { analyticsProcessingAllowed: true, marketingAllowed: false, preferencesProcessingAllowed: false, saleOfDataAllowed: false };
const NO = { analyticsProcessingAllowed: false, marketingAllowed: false, preferencesProcessingAllowed: false, saleOfDataAllowed: false };

test('pixel source matches the event list', async () => {
  const { pixelInSync } = await import(path.join(ROOT, 'scripts', 'tracking', 'build-pixel.mjs'));
  expect(pixelInSync()).toBe(true);
});

test('subscribes once to every listed event and to nothing else', () => {
  const s = sandbox(YES);
  expect(Object.keys(s.subs).sort()).toEqual(LIST.events.map((e) => e.name).sort());
  for (const name of Object.keys(s.subs)) expect(s.subs[name]).toHaveLength(1);
});

test('loads gtag for the GA4 id without a page view', async () => {
  const s = sandbox(YES);
  await s.flush();
  expect(s.scripts).toHaveLength(1);
  expect(s.scripts[0].src).toBe('https://www.googletagmanager.com/gtag/js?id=' + LIST.ga4_measurement_id);
  const config = s.calls().find((c) => c[0] === 'config');
  expect(config).toEqual(['config', LIST.ga4_measurement_id, { send_page_view: false }]);
  expect(s.calls().find((c) => c[0] === 'consent')).toEqual(['consent', 'default', {
    analytics_storage: 'granted', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied',
  }]);
});

test('forwards one GA4 event with the shop page, kevin_option and no empty fields', async () => {
  const s = sandbox(YES);
  s.fire('kevin_colour_selected', {
    colour: 'red', source: 'swatch', option: 'red', page_path: '/pages/configure', device_class: 'mobile',
    new_or_returning: 'new', utm_source: '', gclid: undefined, long: 'x'.repeat(150), count: 2,
  });
  await s.flush();
  const ev = s.events();
  expect(ev).toHaveLength(1);
  const [, name, params] = ev[0];
  expect(name).toBe(LIST.events.find((e) => e.name === 'kevin_colour_selected').ga4_name);
  expect(params).toMatchObject({
    send_to: LIST.ga4_measurement_id,
    page_location: 'https://mitipi.eu/pages/configure?plan=buy',
    page_referrer: 'https://www.google.com/',
    page_title: 'Configure KEVIN',
    colour: 'red', source: 'swatch', kevin_option: 'red', page_path: '/pages/configure', device_class: 'mobile', new_or_returning: 'new', count: 2,
  });
  expect(params).not.toHaveProperty('option');
  expect(params).not.toHaveProperty('utm_source');
  expect(params).not.toHaveProperty('gclid');
  expect(params.long).toHaveLength(100);
});

test('sends nothing without analytics consent, then starts once consent is given', async () => {
  const s = sandbox(NO);
  s.fire('kevin_cta_click', { label: 'hero_configure', location: 'hero' });
  await s.flush();
  expect(s.events()).toHaveLength(0);
  s.consent({ ...YES, marketingAllowed: true });
  expect(s.calls().filter((c) => c[0] === 'consent' && c[1] === 'update')).toEqual([['consent', 'update', {
    analytics_storage: 'granted', ad_storage: 'granted', ad_user_data: 'granted', ad_personalization: 'granted',
  }]]);
  s.fire('kevin_cta_click', { label: 'hero_configure', location: 'hero' });
  await s.flush();
  expect(s.events()).toHaveLength(1);
  s.consent(NO);
  s.fire('kevin_cta_click', { label: 'hero_configure', location: 'hero' });
  await s.flush();
  expect(s.events()).toHaveLength(1);
});

test('every listed event reaches GA4 under its ga4_name', async () => {
  const s = sandbox(YES);
  for (const e of LIST.events) s.fire(e.name, { page_path: '/' });
  await s.flush();
  expect(s.events().map((c) => c[1])).toEqual(LIST.events.map((e) => e.ga4_name));
});

test('joins the storefront visit: reuses the _ga client id and the GA4 session id', async () => {
  const stream = '_ga_' + LIST.ga4_measurement_id.slice(2);
  for (const [gs, sid] of [['GS1.1.1732700000.3.1.1732700500.0.0.0', '1732700000'], ['GS2.1.s1732700000$o3$g1$t1732700500$j0$l0$h0', '1732700000']]) {
    const s = sandbox(YES, { _ga: 'GA1.1.123456789.1732600000', [stream]: gs });
    await s.flush();
    expect(s.calls().find((c) => c[0] === 'config')).toEqual(['config', LIST.ga4_measurement_id, {
      send_page_view: false, client_id: '123456789.1732600000', session_id: sid,
    }]);
  }
  const bare = sandbox(YES);
  bare.fire('kevin_cta_click', { label: 'x' });
  await bare.flush();
  expect(bare.calls().find((c) => c[0] === 'config')).toEqual(['config', LIST.ga4_measurement_id, { send_page_view: false }]);
  const iConfig = bare.calls().findIndex((c) => c[0] === 'config');
  const iEvent = bare.calls().findIndex((c) => c[0] === 'event');
  expect(iConfig).toBeLessThan(iEvent);
});
