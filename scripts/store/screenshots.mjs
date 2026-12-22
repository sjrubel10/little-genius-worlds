/**
 * Phone screenshots for the Google Play listing: 1080 x 1920 PNG (9:16), in Bengali and English.
 * Start the web preview first:  npx expo start --web --port 8090
 * Then:                         node scripts/store/screenshots.mjs [bn|en]
 * Output: store/screenshots/<lang>/NN-name.png
 */
import fs from 'node:fs';
import { open } from '../../tests/e2e/driver.mjs';

const lang = process.argv[2] ?? 'bn';
const out = `store/screenshots/${lang}`;
fs.mkdirSync(out, { recursive: true });

// What a parent should see first: the world map, then one screen per kind of activity.
const SCREENS = [
  ['home', '/home'],
  ['alphabet', `/alphabet/${lang}`],
  ['tracing', `/writing/letters?char=${encodeURIComponent(lang === 'bn' ? 'ক' : 'A')}`],
  ['math', '/math/addition'],
  ['games', '/games'],
  ['drawing', '/drawing'],
  ['stories', '/stories'],
  ['poems', '/poems'],
];

const a = await open({ width: 360, height: 640, scale: 3 });
try {
  if (lang === 'bn') {
    await a.go('/'); await a.at(/onboarding\/language/, 90000);
    await a.tap('বাংলা'); await a.tap('পরের'); await a.at(/onboarding$/);
    await a.tap('পরের'); await a.tap('পরের'); await a.tap('শুরু করি');
    await a.tap(/^আমি অভিভাবক/); await a.tap('পরের'); await a.at(/profile\/create/);
    await a.type('ডাকনাম', 'টুনি'); await a.tap('৫'); await a.tap('শুরু করি'); await a.at(/home/);
  } else {
    await a.setUp({ nickname: 'Mia', age: 5, learn: 'English' });
  }
  for (const [i, [name, path]] of SCREENS.entries()) {
    await a.go(path);
    await a.find(lang === 'bn' ? /^(ফিরে যাও|আমার প্রোফাইল)$/ : /^(Back|My profile)$/, 30000);
    await a.sleep(2200); // fonts, pictures and the pop-in animations settle
    await a.page.screenshot({ path: `${out}/${String(i + 1).padStart(2, '0')}-${name}.png` });
    console.log('saved', name);
  }
} catch (e) {
  console.log('FAIL', e.message, a.page.url());
  process.exitCode = 1;
} finally {
  await a.browser.close();
}
