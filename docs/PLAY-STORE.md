# Uploading to Google Play for testing

Everything the Play Console asks for, in the order it asks. Answers below match what this build does:
no data leaves the device, no ads, no purchases, no account.

## 0. What you need
- A Google Play developer account (one-time US $25): https://play.google.com/console
- The app bundle (`.aab`) from EAS: `npx eas-cli@latest build --platform android --profile production`
- The files in `store/`: icon, feature graphic, screenshots, listing text (`store/listing.md`), privacy policy (`store/privacy-policy.html`)

> **New personal developer accounts:** Google requires a *closed test* with at least **12 testers for 14 days** before the app can go to production. Internal testing (up to 100 testers) has no such wait and is the quickest way to try the app on real phones.

## 1. Create the app
Play Console → **Create app**
- App name: `Little Genius World: Kids ABC`
- Default language: English (United States) — add Bengali later under Translations
- App or game: **App** · Free or paid: **Free**
- Tick the declarations → Create

## 2. Upload the first build (Internal testing)
Testing → **Internal testing** → Create new release
- Play App Signing: **Use Google-generated key** (recommended). EAS keeps the upload key; nothing to do.
- Upload the `.aab` file
- Release name: `1.0.0 (3)` · Release notes: `First test version`
- Testers tab: create an e-mail list with the Gmail addresses of your testers → Save → copy the **opt-in link** and send it to them.

The first upload must be done by hand in the Console. Later builds can be sent with `npx eas-cli@latest submit --platform android` once a Google service-account key is set up (see https://docs.expo.dev/submit/android/).

## 3. Privacy policy
Put `store/privacy-policy.html` on any public web page and paste the link in
App content → **Privacy policy**. Replace `[CONTACT E-MAIL]` in it first.
Free options: Google Sites (paste the text), GitHub Pages, or a shared page.

## 4. App content (Policy → App content)
| Section | Answer |
|---|---|
| **App access** | All functionality is available without special access |
| **Ads** | No, my app does not contain ads |
| **Content rating** | Start questionnaire → category **Reference, News, or Educational**. Answer **No** to every question (violence, fear, sexuality, language, drugs, gambling, user interaction/chat, sharing location, purchases). Expected rating: Everyone / PEGI 3 / IARC 3+ |
| **Target audience and content** | Age groups: **5 and under, 6–8, 9–12**. "Could the app unintentionally appeal to children?" — not asked when children are targeted. Store presence: the app is designed for children → it joins the **Families** programme |
| **News app** | No |
| **COVID-19 contact tracing** | No |
| **Data safety** | see section 5 |
| **Government app** | No |
| **Financial features** | None |
| **Health** | None |
| **Advertising ID** | No (the permission is blocked in `app.json`) |

### Families policy checklist (already met by the code)
- No ads SDK, no analytics SDK, no advertising ID (`com.google.android.gms.permission.AD_ID` is blocked)
- No camera, microphone, location, contacts or storage permissions (all blocked in `app.json`)
- No links leaving the app in the children's area; parent area behind a hold-to-open gate
- Content suitable for ages 1–10; pictures are drawn in code, Fluent 3D (MIT) or free Wikimedia Commons photos (credited in the app), sounds are generated, Bengali recordings are CC0 or CC BY-SA 4.0 (credited in the app)

## 5. Data safety form
| Question | Answer |
|---|---|
| Does your app collect or share any of the required user data types? | **No** |
| Is all of the user data collected by your app encrypted in transit? | (not asked when nothing is collected) |
| Do you provide a way for users to request that their data be deleted? | (not asked) — the app has in-app *Erase all data* anyway |

Why "No": Google counts data as *collected* only when it is sent off the device. This build keeps the child's nickname, age, progress and drawings on the device only; it makes no network requests (checked by the browser tests, which fail on any request to another server).

> If you later turn on the optional Firebase cloud backup (`EXPO_PUBLIC_FIREBASE_*`), this answer changes: you must declare *Personal info → Name* (nickname), *App activity → App interactions*, encrypted in transit, deletable on request — and update the privacy policy.

## 6. Store listing
Grow → Store presence → **Main store listing**: copy from `store/listing.md`, upload
- App icon: `store/icon-512.png`
- Feature graphic: `store/feature-graphic.png`
- Phone screenshots: `store/screenshots/en/` (and `store/screenshots/bn/` in the Bengali translation)
- Category: Education · Contact e-mail: yours

## 7. Send for review
Publishing overview → **Send changes for review**. Internal testing releases are usually available within minutes to a few hours; the first review of a children's app can take several days.

## Rebuilding the pictures
```
npx expo start --web --port 8090          # in one terminal
node scripts/store/screenshots.mjs bn     # in another
node scripts/store/screenshots.mjs en
node scripts/store/graphics.mjs
```
