# Development checklist

Last full test run: 22 December 2026, on Windows, in Microsoft Edge and on the Firebase emulators. **The app has not yet run on a phone or tablet.**

## Phases

| Phase | State | Tested by |
| --- | --- | --- |
| 1. Foundation: navigation, design, four languages, right-to-left | Done | Browser, component tests |
| 2. Database: SQLite, migrations, child profiles | Done | Unit tests, browser reloads |
| 3. Core learning: alphabet, words, sentences, numbers, maths | Done | Unit tests, browser |
| 4. Interactive learning: writing, drawing, poems, stories | Done | Unit tests, browser |
| 5. Games: all 15 | Done | Each one played to the end in the browser |
| 6. Offline: sync queue, download manager | Done | Unit tests with a local server |
| 7. Firebase: accounts, sync, security rules | Code done, no project connected | Emulators only |
| 8. Parent area: hold-to-open gate (no PIN), report, screen time, settings, deletion | Done | Browser |
| 9. Testing and release | Open, see below | |

## Results of the last run

- Unit and component tests: 57 of 57
- Firebase emulator tests: 7 of 7
- Browser test scripts: 10 of 10, including 320 px and 1024 px wide screens
- Type check and lint: clean. `expo-doctor`: 20 of 20
- JavaScript bundles for Android and iOS build. A signed app has not been built.

## Different from the original specification

| Specified | Now | What is needed |
| --- | --- | --- |
| Rive mascots | Animated vector drawings with all 8 states | `.riv` files from an animator; only the drawing in `Mascot.tsx` changes |
| Recorded pronunciation and songs | Bengali: recordings (see docs/VOICES.md). Other languages: the device's own voice. Poems are read aloud, not sung | Bengali: 72 texts still use the device voice (animal sounds, a few words, numbers above 12, 3 sentences). Hindi, Arabic and English recordings |
| Stroke direction for every letter | English letters and the digits 0–9 have numbers and arrows. Bengali, Hindi and Arabic have a traceable shape without arrows | Stroke order checked by a teacher |
| Word, sentence and free writing | The child writes, but the app does not judge it. Only traced and copied letters and numbers are checked | Handwriting recognition, if wanted |
| Admin panel | Plan only, as requested: `admin-panel/README.md` | |
| Web app | Used for testing. It has no offline start | A service worker |

Content is a first set: 46 words, 12 poems and 4 stories, all in `src/content/`. It was written for this app.

## Before release

- [ ] Native speakers check all Bengali, Hindi and Arabic texts, and a teacher checks the lessons
- [ ] Test on real phones and tablets: sound, voice, drawing, screen reader, a slow device
- [ ] Create the Firebase project, publish the rules, then test registration, password reset and sync against it
- [ ] Confirm that `com.littlegeniusworld.app` and the name are free to use
- [ ] A lawyer checks consent and privacy for each country. The app has no ads, analytics, tracking or microphone use, but that alone does not prove COPPA or GDPR-K compliance
- [ ] Publish a privacy policy, and complete the Google Play Families and Apple Kids Category forms
- [ ] Look at the 23 moderate findings of `npm audit`. Its automatic fix makes breaking changes and was not used
- [ ] Build and submit with EAS
