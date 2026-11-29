// KEVIN configurator funnel -> GA4 (added 26 Nov 2026, same property as the Google & YouTube app).
// The live theme (layout/theme.liquid, configurator page only) publishes these events.
// Add to cart, checkout and purchase stay with the Google & YouTube app.
const GA_ID = 'G-13FFRZZ3QJ';

const tag = document.createElement('script');
tag.async = true;
tag.src = 'https://www.googletagmanager.com/gtag/js?id=' + GA_ID;
document.head.appendChild(tag);
window.dataLayer = window.dataLayer || [];
function gtag() { dataLayer.push(arguments); }

const privacy = (init && init.customerPrivacy) || {};
const ads = privacy.marketingAllowed ? 'granted' : 'denied';
gtag('consent', 'default', {
  analytics_storage: 'granted',
  ad_storage: ads, ad_user_data: ads, ad_personalization: ads
});

// Reuse the storefront's GA client id and session so these steps join the
// same visit as the page views and purchases.
const ready = Promise.all([
  browser.cookie.get('_ga').catch(() => ''),
  browser.cookie.get('_ga_13FFRZZ3QJ').catch(() => '')
]).then(([ga, gs]) => {
  const cid = /GA1\.\d+\.(\d+\.\d+)/.exec(ga || '');
  const sid = /GS1\.\d+\.(\d+)/.exec(gs || '') || /GS2\.\d+\.s(\d+)/.exec(gs || '');
  gtag('js', new Date());
  const cfg = { send_page_view: false };
  if (cid) cfg.client_id = cid[1];
  if (sid) cfg.session_id = sid[1];
  gtag('config', GA_ID, cfg);
});

function send(name, event) {
  const loc = (event.context && event.context.document && event.context.document.location) || {};
  ready.then(() => gtag('event', name, {
    kevin_option: (event.customData && event.customData.option) || '',
    page_location: loc.href || '',
    page_path: loc.pathname || ''
  }));
}

analytics.subscribe('kevin_configurator_view', (e) => send('kevin_configurator_view', e));
analytics.subscribe('kevin_colour_selected', (e) => send('kevin_colour_selected', e));
analytics.subscribe('kevin_3d_opened', (e) => send('kevin_3d_opened', e));
analytics.subscribe('kevin_feature_viewed', (e) => send('kevin_feature_viewed', e));
analytics.subscribe('kevin_quantity_changed', (e) => send('kevin_quantity_changed', e));
analytics.subscribe('kevin_cover_added', (e) => send('kevin_cover_added', e));
analytics.subscribe('kevin_checkout_clicked', (e) => send('kevin_checkout_clicked', e));
