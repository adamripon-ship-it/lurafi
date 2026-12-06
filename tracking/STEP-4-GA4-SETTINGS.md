# Step 4: GA4 settings (29 Nov 2026, full agentic mode)

Property "Mitipi - Surfstr" (account a396463135, property p539830819), web stream 14984847058, measurement id G-13FFRZZ3QJ.
Reached in Adam's Chrome as Google login authuser=3 (logins 0-2 have no Mitipi access).

| Setting | Found | Now | Why |
|---|---|---|---|
| Event data retention | 2 months | **14 months** (saved) | Year-on-year comparisons; Explorations older than 2 months were being lost |
| User data retention | 14 months | 14 months | unchanged |
| Enhanced measurement | on | on | page views, scrolls, outbound clicks + 4 more already measured |
| Key events | add_to_cart, begin_checkout, add_payment_info, purchase (+2 lead defaults) | unchanged | Google Ads is linked (5074857193): more key events could feed Ads bidding |
| Google signals | off | **left off** | Turning on accepts Google's advertising-features terms and requires the privacy policy to say so first; on a small shop it also hides rows (thresholds). Do together with step 6 (privacy policy update) |
| Search Console link | none | **not possible yet** | No Search Console property for mitipi.eu is owned by this Google login; needs mitipi.eu verified in Search Console first (DNS record at the domain host or a meta tag in the theme) |
| Stream name / URL | "Lurafi.com", https://www.lurafi.com | unchanged | cosmetic; theme project is also named lurafi, not worth the risk |

Also seen: a bot-like spike on 23 Nov (about 785 "users" from China, English, Chrome, Direct) inflates last week's user counts. GA4 data filters cannot exclude by country; read reports with a Country filter until it passes.
