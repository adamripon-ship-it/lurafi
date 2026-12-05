// KEVIN homepage video events → GA4 (same property as the Google & YouTube app)
const GA_ID = 'G-13FFRZZ3QJ';
const EVENTS = {
  kevin_video_start: 'video_start',
  kevin_video_progress: 'video_progress',
  kevin_video_complete: 'video_complete',
  kevin_video_cta_click: 'video_cta_click',
};

const tag = document.createElement('script');
tag.async = true;
tag.src = 'https://www.googletagmanager.com/gtag/js?id=' + GA_ID;
document.head.appendChild(tag);
window.dataLayer = window.dataLayer || [];
function gtag() { dataLayer.push(arguments); }

// Reuse the storefront's GA client id (cookie "_ga" = GA1.1.<id>) so video
// events join the same visitor as page views and purchases where possible.
const ready = browser.cookie.get('_ga').then((ga) => {
  const clientId = ga ? ga.split('.').slice(-2).join('.') : undefined;
  gtag('js', new Date());
  gtag('config', GA_ID, { send_page_view: false, client_id: clientId });
}).catch(() => {
  gtag('js', new Date());
  gtag('config', GA_ID, { send_page_view: false });
});

Object.keys(EVENTS).forEach((name) => {
  analytics.subscribe(name, (event) => {
    const d = event.customData || {};
    ready.then(() => gtag('event', EVENTS[name], {
      video_title: d.video_title,
      video_duration: d.video_duration,
      video_current_time: d.video_current_time,
      video_percent: d.video_percent,
      replay: d.replay,
      link_url: d.link_url,
      locale: d.locale,
      page_location: event.context && event.context.document && event.context.document.location.href,
    }));
  });
});
