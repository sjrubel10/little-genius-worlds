# Little Genius World

A learning app for children aged 1–10 in Bengali, English, Arabic and Hindi: letters, words, numbers, maths, writing, poems, stories, 15 games, drawing and rewards, with a protected area for parents. It works fully offline. A cloud account is optional.

Built with Expo SDK 58, React Native and TypeScript. The state of every feature is in [docs/CHECKLIST.md](docs/CHECKLIST.md).

## Run it

Needs Node 24 or later.

```bash
npm install
npx expo start          # then: a = Android, i = iOS, w = web
```

The app uses native modules, so use a development build on phones rather than Expo Go:

```bash
npx eas-cli@latest login
npx eas-cli@latest build --profile development --platform android
```

`--profile preview` gives an APK to install and share; `--profile production` gives the store build. Builds run in the cloud, so Android Studio and Xcode are not needed. `ios/` and `android/` are generated; change native settings in `app.json`.

## Turn on the cloud (optional)

Without this step the app says the cloud is not set up, and everything else works.

1. Create a Firebase project. Enable **Authentication → Email/Password**, **Firestore** and **Storage**.
2. Copy `.env.example` to `.env.local` and fill in the web app's values. They are public identifiers, not secrets. Never put a service-account key in this app.
3. Publish the access rules: `npx firebase-tools deploy --only firestore:rules,storage --project <your-project-id>`
4. Restart `npx expo start`.

## Tests

| Command | What it covers |
| --- | --- |
| `npm run test:core` | Database and migrations, sync, downloads, content, questions, games, tracing |
| `npm run test:ui` | Shared components, right-to-left layout |
| `npm run test:cloud` | Accounts, security rules and sync on the Firebase emulators. Needs Java 25 and `npm i -g firebase-tools` |
| `npm run test:e2e` | The whole app in Edge, two tests at a time. Start `npx expo start --web --port 8090` first; set `CHROME` for another browser |
| `npm run typecheck`, `npm run lint` | Types and code style |

## Where things are

| Path | Contents |
| --- | --- |
| `app/` | Screens (Expo Router) |
| `src/core/` | Rules without React Native: questions, games, tracing, merging. Can be reused by a web app |
| `src/content/` | All learning content as JSON, checked by `schema.ts` |
| `src/localization/strings.txt` | Interface texts, one row per text. Run `npm run i18n` after a change |
| `src/database/` | SQLite, migrations, repository |
| `src/services/` | Sync, Firebase, downloads, audio, secure storage |
| `src/components/`, `src/features/games/` | Interface parts and game engines |
| `scripts/` | Generators for texts, tracing guides, sounds and icons |
| `admin-panel/` | Plan for the separate web admin panel |

## How data is kept

- Everything is saved in SQLite on the device first. With a cloud account, a queue uploads it later and retries after errors.
- Two devices can be used offline and synced in any order: the best score, completed state and rewards are kept.
- Deleting a child leaves a marker in the cloud, so an old device cannot bring the data back.
- No PIN: the parent area opens when a grown-up holds the lock for 2 seconds, so a quick tap by a small child does not open it. Drawings and writing never leave the device.

## Pictures and voices

- Big 3D pictures: [Microsoft Fluent Emoji](https://github.com/microsoft/fluentui-emoji) (MIT licence), made small (192 px WebP) by `node scripts/build-pictures.mjs`. The script finds every emoji used in `app/` and `src/` and writes `src/components/pictures.ts`; an emoji without a picture is shown in the system font.
- Real photos for words with no fitting 3D picture (ইলিশ, কদম, কামরাঙা …): Wikimedia Commons, free licences only, 256 px WebP. `scripts/photos.json` names the Wikipedia article (or Commons file) per word; `node scripts/build-photos.mjs` (needs `VOICE_CONTACT`) downloads them and writes `src/components/photos.ts` and `src/content/photo-credits.json`, which the parent's About page shows. Set `SHEET` to a PNG path to check all photos by eye. A test makes sure no two words show the same picture.
- Bengali voice: see [docs/VOICES.md](docs/VOICES.md).
- Letters, words and colours play by themselves: the card is said slowly ("A … for Apple"), a short pause, then the next card; after five cards a small "which one?" game. `src/components/Deck.tsx`.
