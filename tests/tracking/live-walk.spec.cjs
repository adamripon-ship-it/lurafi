// Robot visitor for the KEVIN tracking (for later, against a preview theme):
//   BASE_URL=https://mitipi.eu PREVIEW_THEME_ID=<id> NODE_PATH=<node_modules> \
//     npx playwright test -c tests/tracking/playwright.tracking.config.cjs
// It accepts the cookie banner, walks home page, brand film, 3D viewer and configurator
// up to checkout, and asserts each expected custom event was published exactly once with
// the right fields. cart/add.js, cart.js, cart/change.js and /checkout are answered with stubs,
// so no visitor cart, checkout or order is created. Note: the 3D viewer's live price quote calls
// the Storefront API cartCreate (existing theme behaviour, a throwaway cart not tied to the
// visitor); it is left real so prices load.
// Do NOT point it at the live theme before the new module is published there: the new events
// do not exist on live yet and the run would fail (and send test hits to GA4).
const { test, expect } = require('@playwright/test');

const BASE_URL = (process.env.BASE_URL || '').replace(/\/$/, '');
const PREVIEW = process.env.PREVIEW_THEME_ID || '';

function url(path) {
  const u = new URL(BASE_URL + path);
  if (PREVIEW) u.searchParams.set('preview_theme_id', PREVIEW);
  return u.toString();
}

// Wraps Shopify.analytics.publish as soon as Shopify defines it, and blocks link navigation
// while window.__blockNav is true so one page load can cover many clicks.
const INIT = () => {
  window.__blockNav = true;
  window.addEventListener('click', (e) => {
    const a = e.target && e.target.closest && e.target.closest('a[href]');
    if (a && window.__blockNav) e.preventDefault();
  }, true);
  const wrap = (fn) => {
    if (typeof fn !== 'function' || fn.__kevinWrapped) return fn;
    const w = function (name, payload) {
      try { if (String(name).startsWith('kevin_')) window.__kevinRecord({ name, payload, path: location.pathname }); } catch (e) {}
      return fn.apply(this, arguments);
    };
    w.__kevinWrapped = true;
    return w;
  };
  const trap = (obj, prop, onSet) => {
    let value = obj[prop];
    try {
      Object.defineProperty(obj, prop, { configurable: true, enumerable: true, get: () => value, set: (v) => { value = onSet(v); } });
    } catch (e) { return; }
    if (value !== undefined) value = onSet(value);
  };
  trap(window, 'Shopify', (s) => {
    if (s && typeof s === 'object' && !s.__kevinTrap) {
      s.__kevinTrap = true;
      trap(s, 'analytics', (a) => {
        if (a && typeof a === 'object' && !a.__kevinTrap) { a.__kevinTrap = true; trap(a, 'publish', wrap); }
        return a;
      });
    }
    return s;
  });
};

test.skip(!BASE_URL, 'set BASE_URL (and PREVIEW_THEME_ID) to run the live walk');

test('robot visitor: every expected event published exactly once', async ({ page }) => {
  const events = [];
  // GA4 hits from any frame (the custom pixel runs in a sandbox iframe); one /g/collect request
  // can carry several events (URL en= plus one line per event in the body).
  const ga4 = [];
  page.on('request', (req) => {
    if (!/\/g\/collect/.test(req.url())) return;
    const lines = [req.url().split('?')[1] || ''].concat((req.postData() || '').split('\n'));
    for (const line of lines) { const en = new URLSearchParams(line).get('en'); if (en) ga4.push(en); }
  });
  await page.exposeBinding('__kevinRecord', (_src, e) => events.push(e));
  await page.addInitScript(INIT);
  // Playwright's Chromium cannot decode the H.264 film: once play is pressed, report 6 s as played
  // so the watch-time event has something to send.
  await page.addInitScript(() => {
    const d = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'played');
    Object.defineProperty(HTMLMediaElement.prototype, 'played', { configurable: true, get() {
      return window.__filmStarted ? { length: 1, start: () => 0, end: () => 6 } : d.get.call(this);
    } });
  });
  // Shopify's preview bar (only on ?preview_theme_id) sits over the cookie banner; hide it in preview runs.
  if (PREVIEW) await page.addInitScript(() => document.addEventListener('DOMContentLoaded', () => {
    const s = document.createElement('style'); s.textContent = '#PBarNextFrameWrapper,#PBarNextFrame{display:none!important}'; document.head.appendChild(s);
  }));

  const emptyCart = { token: 'stub', item_count: 0, items: [], total_price: 0, currency: 'CHF' };
  await page.route(/\/cart\/add(\.js)?(\?|$)/, (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ items: [] }) }));
  await page.route(/\/cart\/(change|update|clear)(\.js)?(\?|$)/, (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(emptyCart) }));
  await page.route(/\/cart\.js(\?|$)/, (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(emptyCart) }));
  await page.route(/\/checkouts?(\/|\?|$)/, (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>stub checkout</title>stub' }));

  const of = (name, path) => events.filter((e) => e.name === name && (!path || e.path === path));
  const once = async (name, match, path) => {
    await expect.poll(() => of(name, path).filter((e) => !match || Object.entries(match).every(([k, v]) => e.payload[k] === v)).length, { timeout: 60000, message: name + ' ' + JSON.stringify(match || {}) }).toBe(1);
  };
  const tap = (selector) => page.locator(selector).first().evaluate((el) => el.click());

  // Home page
  await page.goto(url('/'));
  const accept = page.locator('#shopify-pc__banner button[id*="accept"], #shopify-pc__banner__btn-accept');
  if (await accept.first().isVisible({ timeout: 15000 }).catch(() => false)) await accept.first().click();
  const home = new URL(page.url()).pathname;

  await once('kevin_press_logo_seen', null, home);
  await tap('.hero-banner__cta--primary');
  await once('kevin_cta_click', { label: 'hero_configure', location: 'hero' }, home);

  await page.locator('#product').scrollIntoViewIfNeeded();
  await tap('#product [data-ke-load]');
  await once('kevin_3d_opened', { viewer: 'home', source: 'load_button', option: '3d' }, home);
  await tap('#product [data-ke-colour="red"]');
  await once('kevin_colour_selected', { colour: 'red', source: 'swatch', option: 'red' }, home);
  await tap('#product [data-ke-feature]');
  await once('kevin_feature_viewed', { viewer: 'home', source: 'button' }, home);
  await tap('#product [data-ke-orbit]');
  await once('kevin_3d_interaction', { viewer: 'home', interaction: 'view' }, home);
  await page.waitForTimeout(1500);
  await tap('#product [data-ke-plus="cover"]');
  await once('kevin_cover_added', { colour: 'red', location: 'home_3d' }, home);
  await page.waitForFunction(() => { const b = document.querySelector('#product [data-ke-buy]'); return b && !b.disabled; }, null, { timeout: 30000 });
  await tap('#product [data-ke-buy]');
  await once('kevin_cta_click', { label: '3d_add_selection', location: 'home_3d' }, home);
  expect(of('kevin_checkout_clicked', home)).toHaveLength(0);

  await tap('details[data-kevin-faq] summary');
  await once('kevin_faq_opened', { question: 'q1' }, home);

  await page.locator('.lp-video').first().scrollIntoViewIfNeeded();
  await tap('[data-lp-video-play]');
  await once('kevin_video_start', { video_title: 'KEVIN brand film', replay: false }, home);
  await page.evaluate(() => { window.__filmStarted = true; });

  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  for (const p of [25, 50, 75]) await once('kevin_scroll_depth', { percent: p }, home);
  expect(of('kevin_scroll_depth', home).map((e) => e.payload.percent).sort()).toEqual([25, 50, 75]);

  // Configurator: leave the home page the way a visitor does, through a link (the film's watch
  // time is reported on that click).
  await page.evaluate(() => { window.__blockNav = false; });
  await Promise.all([page.waitForURL(/\/pages\/configure/), tap('[data-kevin-label="pricing_buy"]')]);
  await once('kevin_video_watch_time', { trigger: 'link' }, home);
  const conf = new URL(page.url()).pathname;
  await once('kevin_configurator_view', { plan: 'buy', option: 'buy' }, conf);
  await tap('[data-ke-view]');
  await once('kevin_3d_opened', { viewer: 'configure', source: '3d_tab' }, conf);
  await tap('[data-configure-qty-plus]');
  await once('kevin_quantity_changed', { direction: 'plus', location: 'configurator', option: 'plus' }, conf);
  await tap('[data-cover-colour] [data-cover-plus]');
  await once('kevin_cover_added', { location: 'configurator' }, conf);
  await page.waitForTimeout(1000);
  await tap('kevin-explorer [data-ke-plus="device"]');
  await once('kevin_quantity_changed', { location: '3d_view' }, conf);
  await page.waitForFunction(() => { const b = document.querySelector('[data-configure-checkout]'); return b && !b.disabled; }, null, { timeout: 30000 });
  await tap('kevin-explorer [data-ke-checkout]');
  await once('kevin_checkout_clicked', { origin: '3d_view', option: '3d_view' }, conf);
  expect(of('kevin_checkout_clicked', conf)).toHaveLength(1);

  // EXPECT_GA4=1 (after the "KEVIN to GA4" pixel is connected and the old two are off):
  // every published KEVIN event reaches GA4 exactly once, nothing doubled.
  if (process.env.EXPECT_GA4) {
    await page.waitForTimeout(8000);
    const list = require('../../docs/tracking/events.json').events;
    const ga4Name = Object.fromEntries(list.map((e) => [e.name, e.ga4_name]));
    const ours = new Set(list.map((e) => e.ga4_name));
    const want = {}; const got = {};
    for (const e of events) want[ga4Name[e.name]] = (want[ga4Name[e.name]] || 0) + 1;
    for (const en of ga4) if (ours.has(en)) got[en] = (got[en] || 0) + 1;
    console.log('GA4 hits', JSON.stringify(got));
    expect(got).toEqual(want);
  } else {
    console.log('GA4 hits (not checked)', JSON.stringify(ga4));
  }

  // Common fields on every event
  for (const e of events) {
    expect(e.payload, e.name).toMatchObject({ page_path: expect.any(String), device_class: expect.any(String) });
    expect(['new', 'returning', 'unknown']).toContain(e.payload.new_or_returning);
  }
});
