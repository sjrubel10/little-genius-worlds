// Every main screen on one screen size: nothing may stick out sideways. Usage: node sizes.mjs 320 568
import { run } from './run.mjs';
const [width = 320, height = 568] = process.argv.slice(2).map(Number);
const PATHS = ['/home', '/languages', '/languages/bn', '/languages/ar', '/alphabet/bn', '/alphabet/hi', '/languages/words', '/languages/colors', '/languages/sentences', '/languages/composition', '/numbers', '/math', '/math/addition', '/writing', '/writing/letters', '/writing/sentences', '/writing/dots', '/poems', '/poems/bn-p1', '/stories', '/stories/st-star', '/games', '/games/memory-match', '/drawing', '/rewards', '/profile/switch'];
await run(`sizes-${width}`, async (a, step) => {
  await step('set up', () => a.setUp({ learn: 'বাংলা' }));
  for (const p of PATHS) await step(p, async () => {
    await a.go(p);
    await a.find(p === '/home' ? /./ : 'Back', 20000);
    await a.sleep(500);
    await a.shot(`s${width}${p.replaceAll('/', '-')}`);
    const wide = await a.page.evaluate(() => {
      const inScroller = (e) => { for (let x = e.parentElement; x; x = x.parentElement) if (x.scrollWidth > x.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(x).overflowX)) return true; return false; };
      return [...document.querySelectorAll('[role="button"],[role="radio"],[role="tab"],input,textarea')].filter((e) => e.checkVisibility() && !e.closest('[aria-hidden="true"]')).filter((e) => { const b = e.getBoundingClientRect(); return b.width && (b.left < -1 || b.right > innerWidth + 1) && !inScroller(e); }).map((e) => (e.getAttribute('aria-label') ?? e.textContent).slice(0, 30));
    });
    if (wide.length) throw new Error(`sticks out: ${wide.join(' | ')}`);
  });
}, { width, height });
