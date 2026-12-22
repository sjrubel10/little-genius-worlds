import { run, solve } from './run.mjs';
await run('parent', async (a, step) => {
  await step('set up', () => a.setUp({ age: 8 }));
  await step('a finished lesson', async () => { await a.go('/math/addition'); await a.find('Back', 20000); await a.sleep(300); await solve(a); });
  await step('the gate cannot be passed by address, a tap or a short press', async () => {
    const closed = async () => { await a.sleep(300); if (/Child profiles|Settings\b.*App language/s.test(await a.page.evaluate(() => document.body.innerText))) throw new Error('gate opened'); };
    await a.go('/parent/settings'); await a.text(/Hold the lock/, 20000); await a.tap(/Hold the lock/); await closed(); await a.hold(undefined, 700); await closed(); await a.shot('gate');
    await a.go('/auth'); await a.text(/Hold the lock/, 20000);
    await a.go('/parent'); await a.text(/Hold the lock/, 20000); await a.hold(); await a.text(/Child profiles/);
  });
  await step('report', async () => { await a.shot('dashboard'); await a.tap(/^Tuni/); await a.text(/Lessons completed\s*1/); await a.text(/Math\s*\d+%/); await a.shot('report'); });
  await step('account and downloads say the cloud is missing', async () => {
    await a.tap('Back'); await a.tap('Cloud account'); await a.text(/Cloud is not set up/); await a.tap('Back'); await a.tap('Offline downloads'); await a.text(/No cloud server/); await a.tap('Back');
  });
  await step('second child', async () => { await a.tap(/Add child$/); await a.type('Nickname', 'Rafi'); await a.tap('3'); await a.tap("Let's start"); await a.text(/Rafi/); });
  await step('Arabic interface is mirrored', async () => {
    await a.tap('Settings'); await a.page.evaluate(() => [...document.querySelectorAll('[role]')].find((e) => e.checkVisibility() && (e.getAttribute('aria-label') ?? e.textContent).trim() === 'العربية').click()); await a.text(/الإعدادات/); await a.shot('settings-ar');
    await a.tap('رجوع'); await a.tap('رجوع'); await a.sleep(300); await a.go('/home'); await a.text(/مرحبًا Tuni/, 20000); await a.sleep(500); await a.shot('home-ar');
    const x = await (await a.find('ملفي')).evaluate((e) => e.getBoundingClientRect().x); if (x < 200) throw new Error('avatar should be on the right, x=' + x);
  });
  await step('leaving locks the gate', async () => { await a.tap('لوحة ولي الأمر'); await a.text(/القفل/); await a.hold(); await a.text(/ملفات الأطفال/); });
  await step('screen time ends the session and extra time reopens it', async () => {
    await a.tap(/^Tuni/); await a.tap('١٥ دقيقة'); await a.sleep(300);
    // 16 minutes of use, sent through the same timer event the app uses.
    await a.page.evaluate(() => { globalThis.__tick?.(960); });
    await a.sleep(400); await a.tap('رجوع'); await a.tap('رجوع'); await a.text(/حان وقت الراحة/); await a.shot('rest-ar');
    await a.tap(/للكبار فقط$/); await a.hold(); await a.tap(/^Tuni/); await a.tap(/إضافية/); await a.sleep(400);
    await a.go('/home'); await a.text(/مرحبًا Tuni/, 20000); await a.sleep(500);
    if (/حان وقت الراحة/.test(await a.page.evaluate(() => document.body.innerText))) throw new Error('still blocked');
  });
  await step('delete a child', async () => { await a.go('/parent'); await a.hold(); await a.tap(/^Rafi/); await a.tap('حذف'); await a.text(/نهائيًا/); await a.tap('حذف'); await a.sleep(800); if (/Rafi/.test(await a.page.evaluate(() => document.body.innerText))) throw new Error('still listed'); });
  await step('erase everything starts over', async () => { await a.tap('الإعدادات'); await a.tap(/^مسح كل البيانات/); await a.text(/هل أنت متأكد/); await a.tap('حذف'); await a.at(/onboarding\/language/, 15000); });
});
