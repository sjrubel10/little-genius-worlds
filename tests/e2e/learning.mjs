import { run, solve } from './run.mjs';
await run('learning', async (a, step) => {
  await step('set up', () => a.setUp({ age: 10 }));
  await step('words', async () => {
    await a.go('/languages/words?cat=animals');
    await a.tap('Pause', 20000); await a.shot('words');
    await a.tap('butterfly'); await a.tap('Next');
    await a.text(/\+3 ⭐/); await a.text(/Birds|Fruits|Vegetables|Nature/);
  });
  await step('alphabet keeps the place', async () => {
    await a.go('/alphabet/en?group=uppercase');
    await a.tap('Next', 20000); await a.tap('Next'); await a.shot('alphabet'); await a.sleep(500);
    await a.go('/alphabet/en?group=uppercase'); await a.text(/\bCat\b/, 20000);
  });
  await step('alphabet to the end', async () => { await a.tap('Pause'); await a.tap('Z'); await a.tap('Next'); await a.text(/Letter Explorer/); await a.shot('badge'); });
  await step('colours with real things and a small quiz', async () => {
    await a.go('/languages/colors'); await a.text(/Things of this colour/, 20000); await a.text(/strawberry/); await a.shot('colors');
    await a.tap('Pause'); for (let i = 0; i < 5; i++) await a.tap('Next');
    await a.text(/Which one\? Tap it!/); await a.shot('mini-quiz');
  });
  await step('Arabic forms', async () => { await a.go('/alphabet/ar'); await a.text(/Letter forms/, 20000); await a.tap('Next'); await a.shot('arabic-forms'); });
  await step('sentence builder', async () => {
    await a.go('/languages/sentences'); await a.find('Listen', 20000);
    for (const s of ['The cat is small.', 'I see a red ball.', 'We like to play.', 'She reads a book every night.', 'The birds fly over the trees.', 'When it rains, we stay inside.']) { for (const w of s.split(' ')) await a.tap(w); await a.tap('Next'); }
    await a.text(/Score: 100%/);
  });
  await step('numbers', async () => { await a.go('/numbers'); await a.find('Listen', 20000); for (let i = 1; i <= 10; i++) await a.tap(String(i)); await a.text(/⭐/); await a.shot('numbers'); });
  await step('poem lights up line by line and finishes', async () => { await a.go('/poems/en-p1'); await a.tap(/Play$/, 20000); await a.sleep(700); await a.shot('poem'); await a.text(/\+3 ⭐/, 25000); });
  await step('interactive story', async () => {
    await a.go('/stories/st-star'); await a.tap(/The river/, 20000); await a.shot('story'); await a.tap('Next'); await a.tap('Next'); await a.text(/What we learned/);
    await a.tap(/Quiz$/); await a.sleep(300); await solve(a);
  });
  await step('composition is kept', async () => {
    await a.go('/languages/composition'); await a.type('My Family', 'My family is kind. We cook and we laugh together every evening.'); await a.tap('Save'); await a.text(/✓ Save/);
    await a.go('/languages/composition'); await a.sleep(1500);
    const v = await (await a.find('My Family')).evaluate(() => document.querySelector('textarea').value); if (!v.startsWith('My family is kind')) throw new Error('text lost');
  });
  await step('rewards', async () => { await a.go('/rewards'); await a.text(/Certificates/, 20000); await a.shot('rewards'); });
});
