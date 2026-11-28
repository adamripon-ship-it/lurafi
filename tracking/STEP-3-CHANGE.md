# Step 3: one Google pixel "KEVIN to GA4" (prepared 28 Nov 2026, not done)

Shopify admin only (custom pixels have no API). Do all of A, B and C together, within a few minutes, so nothing is counted twice and nothing is missed.

## A. Add the new pixel
Settings > Customer events > Add custom pixel
- Name: `KEVIN to GA4`
- Customer privacy > Permission: Required, tick **Analytics** only
- Data sale: **Data collected does not qualify as data sale**
- Code: replace everything with the content of `tracking/custom-pixel.js` (branch `feat/tracking-module`, commit 89e3973)
- Save, then **Connect**

## B. Keep a copy of the two old pixels
Open "KEVIN configurator to GA4" (296911226) and "KEVIN video to GA4" (290455930), copy each code box into `tracking/old-pixels/<id>.js` and commit.

## C. Switch the two old pixels off
On each of the two: **Disconnect**. Do not delete.

## Check afterwards
`EXPECT_GA4=1 BASE_URL=https://mitipi.eu` robot visitor (`tests/tracking/live-walk.spec.cjs`): every KEVIN action must reach Google exactly once.

## Way back
Disconnect "KEVIN to GA4", reconnect the two old pixels.
