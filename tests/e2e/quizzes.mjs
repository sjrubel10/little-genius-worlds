import { run, solve } from './run.mjs';
await run('quizzes', async (a, step) => {
  await step('set up', () => a.setUp({ age: 10 }));
  for (const [path, name] of [['/languages/quiz?kind=listening', 'listening'], ['/languages/quiz?kind=grammar', 'grammar'], ['/languages/quiz?kind=knowledge', 'knowledge'], ['/math/division', 'division'], ['/math/problems', 'problems'], ['/math/patterns', 'patterns']])
    await step(name, async () => { await a.go(path); await a.find('Back', 20000); await a.sleep(300); await a.shot(`quiz-${name}`); await solve(a); });
});
