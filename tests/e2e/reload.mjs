// Reloading must never lose the database: the old page may still hold its file for a moment.
import { run } from './run.mjs';
await run('reload', async (a, step) => {
  await step('set up', () => a.setUp());
  await step('25 quick reloads', async () => { for (let i = 0; i < 25; i++) { await a.go('/home'); if (i % 3) await a.sleep(i * 40); else await a.text(/Tuni/, 20000); } await a.text(/Tuni/, 20000); });
});
