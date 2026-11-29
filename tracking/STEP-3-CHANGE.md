# Step 3: one Google pixel "KEVIN to GA4" (DONE 29 Nov 2026 ~18:05 CET, Adam's yes)

Shopify admin only (custom pixels have no API). Do all of A, B and C together, within a few minutes, so nothing is counted twice and nothing is missed.

## A. Add the new pixel
Settings > Customer events > Add custom pixel
- Name: `KEVIN to GA4`
- Customer privacy > Permission: Required, tick **Analytics** only
- Data sale: **Data collected does not qualify as data sale**
- Code: replace everything with the content of `tracking/custom-pixel.js` (branch `feat/tracking-module`, commit 98a3ac2; 5101 bytes, sha256 4679405a844b2347...)
- Save, then **Connect**

## B. Keep a copy of the two old pixels
Open "KEVIN configurator to GA4" (296911226) and "KEVIN video to GA4" (290455930), copy each code box into `tracking/old-pixels/<id>.js` and commit.

## C. Switch the two old pixels off
On each of the two: **Disconnect**. Do not delete.

## Check afterwards
`EXPECT_GA4=1 BASE_URL=https://mitipi.eu` robot visitor (`tests/tracking/live-walk.spec.cjs`): every KEVIN action must reach Google exactly once.

## Way back
Disconnect "KEVIN to GA4", reconnect the two old pixels.

## Done 29 Nov 2026 (Adam: "Yes, make the change"; done in his Chrome, store mitipi-2)
- New pixel "KEVIN to GA4" = id 297271674: Analytics only, not a data sale, code checked byte-exact after save, Connected.
- Old pixels 296911226 and 290455930: code copied to `tracking/old-pixels/`, both Disconnected (not deleted).
- Found while copying: both old pixels reused the shop's `_ga` visitor id (configurator one also the session id).
  The new pixel had lost that; added before connecting (commit 98a3ac2, test "joins the storefront visit").
- Live check 18:08 CET (`EXPECT_GA4=1` robot): 12 of 13 event types reached GA4 exactly once, nothing doubled.
  Missing: `video_watch_time` (sent only on pagehide when leaving the home page; never sent by the old pixels).
- Live check: KEVIN hits carry the same client id and session id as the page views (`_ga`, `_ga_13FFRZZ3QJ`).
