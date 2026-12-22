import fs from 'node:fs';
import { run } from './run.mjs';
const guides = JSON.parse(fs.readFileSync('src/content/guides.json', 'utf8'));
await run('writing', async (a, step) => {
  const box = async () => { const e = await a.page.waitForSelector('[data-testid="board"] canvas', { timeout: 25000 }); await e.evaluate((x) => x.scrollIntoView({ block: 'center' })); await a.sleep(150); return e.boundingBox(); };
  const draw = async (line) => {
    const b = await box(); const k = b.width / 100; const m = a.page.mouse;
    await m.move(b.x + line[0][0] * k, b.y + line[0][1] * k); await m.down();
    for (const p of line.slice(1)) await m.move(b.x + p[0] * k, b.y + p[1] * k, { steps: 3 });
    await m.up(); await a.sleep(60);
  };
  await step('set up', () => a.setUp({ age: 6, learn: 'বাংলা' }));
  await step('a wrong shape is not accepted', async () => {
    await a.go('/writing/letters?char=' + encodeURIComponent('ক')); await draw([[10, 90], [90, 92]]); await a.tap(/Check$/); await a.text(/Good try/); await a.shot('trace-wrong'); await a.tap('Try again');
  });
  await step('five traced letters finish the lesson', async () => {
    for (const c of 'কখগঘঙ') { for (const s of guides[c][1]) await draw(s); if (c === 'ক') await a.shot('trace-right'); await a.tap(/Check$/); await a.text(/Great job/); await a.tap('Next'); }
    await a.text(/⭐/);
  });
  await step('stroke order for numbers', async () => { await a.go('/writing/numbers?char=5'); await a.text(/Start at the green 1/, 20000); await box(); await a.sleep(400); await a.shot('trace-5'); });
  await step('look and copy', async () => { await a.go('/writing/copy'); for (const s of guides['অ'][1]) await draw(s); await a.tap(/Check$/); await a.text(/Great job/); });
  await step('word writing', async () => { await a.go('/writing/words'); await draw([[10, 20], [60, 30]]); await a.shot('word'); await a.tap('Done'); await a.sleep(300); });
  await step('connect the dots', async () => { await a.go('/writing/dots'); await a.find('১', 20000); await a.page.evaluate(() => 0); for (const d of ['১', '২', '৩', '৪', '৫']) await a.tap(d); await a.text(/Great job/); await a.shot('dots'); });
  await step('undo, redo, eraser, save, gallery', async () => {
    await a.go('/drawing'); await box(); await a.tap(/Coloring pages 🐟/); await a.sleep(400);
    await draw([[20, 50], [70, 50]]); await draw([[30, 30], [30, 70]]);
    await a.tap('Undo'); await a.tap('Redo'); await a.tap('blue').catch(() => a.tap('নীল')); await draw([[60, 30], [60, 70]]);
    await a.tap('Eraser'); await draw([[60, 45], [60, 55]]); await a.shot('drawing');
    await a.tap(/Save$/); await a.text(/Your picture is saved/); await a.text(/Young Artist/);
    await a.go('/drawing'); await a.tap('My art', 20000); await a.find('Delete'); await a.shot('gallery');
  });
});
