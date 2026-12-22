// Runs every browser test, two at a time. The dev server must be running: npx expo start --web --port 8090
import { spawn } from 'node:child_process';
const jobs = ['onboarding', 'reload', 'learning', 'quizzes', 'writing', 'parent', 'games 0 2', 'games 1 2', 'sizes 320 568', 'sizes 1024 768'];
const failed = [];
const next = () => {
  const job = jobs.shift();
  if (!job) return Promise.resolve();
  const [name, ...args] = job.split(' ');
  return new Promise((done) => {
    let out = '';
    const p = spawn(process.execPath, [`tests/e2e/${name}.mjs`, ...args]);
    p.stdout.on('data', (d) => { out += d; }); p.stderr.on('data', (d) => { out += d; });
    p.on('close', (code) => { console.log(code ? out : `PASS ${job}`); if (code) failed.push(job); done(); });
  }).then(next);
};
await Promise.all([next(), next()]);
console.log(failed.length ? `FAILED: ${failed.join(', ')}` : 'All browser tests passed');
process.exitCode = failed.length ? 1 : 0;
