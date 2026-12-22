// First run, in Bengali, with screenshots of each step; then the data must survive a reload.
import { open } from './driver.mjs';

const a = await open();
try {
  await a.go('/');
  await a.at(/onboarding\/language/, 90000);
  await a.shot('01-language');
  await a.tap('বাংলা'); await a.tap('পরের');
  await a.at(/onboarding$/); await a.shot('02-onboarding');
  await a.tap('পরের'); await a.tap('পরের'); await a.tap('শুরু করি');
  await a.at(/onboarding\/parent/);
  await a.tap(/^আমি অভিভাবক/); await a.shot('03-parent');
  await a.pin('4826'); await a.text(/পিন আবার দিন/); await a.pin('1111'); await a.text(/মেলেনি/);
  await a.pin('4826'); await a.text(/পিন আবার দিন/); await a.pin('4826');
  await a.at(/profile\/create/);
  await a.tap('শুরু করি'); await a.text(/১–২০ অক্ষরের/);
  await a.type('ডাকনাম', 'টুনি'); await a.tap('৫'); await a.shot('04-child');
  await a.tap('শুরু করি');
  await a.at(/home/); await a.text(/হ্যালো, টুনি/); await a.sleep(600); await a.shot('05-home');
  await a.go('/');
  await a.at(/home/, 30000); await a.text(/হ্যালো, টুনি/);
  console.log('PASS onboarding; data kept after reload');
} catch (e) {
  await a.shot('fail-onboarding');
  console.log('FAIL', e.message, a.page.url());
  process.exitCode = 1;
} finally {
  if (a.errors.length) { console.log('BROWSER ERRORS\n' + [...new Set(a.errors)].slice(0, 8).join('\n')); process.exitCode = 1; }
  await a.browser.close();
}
