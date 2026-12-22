// Shared runner: reports the first failure with a screenshot, and any browser error.
import { open } from './driver.mjs';
export async function run(name, work, size) {
  const a = await open(size);
  const t0 = Date.now();
  let step = 'start';
  const s = async (label, f) => { step = label; await f(); console.log(`  ok ${name}: ${label} (${Math.round((Date.now() - t0) / 1000)}s)`); };
  try { await work(a, s); console.log(`PASS ${name}`); } catch (e) {
    await a.shot(`fail-${name}`);
    console.log(`FAIL ${name}: ${step}: ${e.message} @ ${a.page.url()}\n${(await a.page.evaluate(() => document.body.innerText)).slice(0, 500)}`);
    process.exitCode = 1;
  }
  const errors = [...new Set(a.errors)];
  if (errors.length) { console.log(`BROWSER ERRORS ${name}\n${errors.slice(0, 6).join('\n')}`); process.exitCode = 1; }
  await a.browser.close();
}
/** Plays any quiz or game by trying the possible answers until the score appears. */
export async function solve(a, { memory = false } = {}) {
  const end = Date.now() + 45000;
  while (Date.now() < end) {
    const done = await a.page.evaluate(async (isMemory) => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const cards = () => [...document.querySelectorAll('[data-testid="answer"]')].filter((e) => e.checkVisibility() && e.getAttribute('aria-disabled') !== 'true');
      if (/Score: \d+%/.test(document.body.innerText)) return true;
      if (isMemory) {
        const n = cards().length;
        for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
          if (/Score: \d+%/.test(document.body.innerText)) return true;
          const up = (k) => !/ \d+$/.test(cards()[k]?.getAttribute('aria-label') ?? ' 1');
          if (up(i) || up(j)) continue;
          cards()[i].click(); await wait(60); cards()[j].click(); await wait(1120);
        }
      } else for (const c of cards()) { c.click(); await wait(25); }
      await wait(150);
      return false;
    }, memory);
    if (done) return;
  }
  throw new Error('game did not finish');
}
