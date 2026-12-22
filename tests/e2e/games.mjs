// Every one of the 15 games is played to the end. Usage: node games.mjs [part] [parts]
import { run, solve } from './run.mjs';
const [part = 0, parts = 1] = process.argv.slice(2).map(Number);
const GAMES = ['letter-catcher', 'fruit-counting', 'word-builder', 'memory-match', 'color-puzzle', 'shape-matching', 'sound-detective', 'math-adventure', 'missing-letter', 'picture-quiz', 'animal-sound', 'number-puzzle', 'spelling-challenge', 'find-difference', 'alphabet-puzzle'];
await run(`games-${part}`, async (a, step) => {
  await step('set up', () => a.setUp({ age: 4 }));
  for (const g of GAMES.filter((_, i) => i % parts === part)) await step(g, async () => {
    await a.go(`/games/${g}`);
    await a.tap(/Let's start$/, 20000);
    await a.sleep(1500);
    await a.shot(`game-${g}`);
    await solve(a, { memory: g === 'memory-match' });
  });
  await step('results are stored', async () => {
    await a.go('/games');
    await a.text(/Best: \d+%/, 20000);
    const n = await a.page.evaluate(() => document.body.innerText.match(/Best: \d+%/g).length);
    // Two games start at age 5 and 6, so their cards are hidden for a four-year-old.
    const visible = GAMES.filter((g, i) => i % parts === part && !['missing-letter', 'spelling-challenge'].includes(g)).length;
    if (n !== visible) throw new Error(`${n} of ${visible} results shown`);
  });
});
