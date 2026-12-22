// Small helper for driving the web build in a real browser (Edge or Chrome).
import fs from 'node:fs';
import puppeteer from 'puppeteer-core';

export const URL_BASE = process.env.APP_URL ?? 'http://localhost:8090';
const SHOTS = process.env.SHOTS ?? 'node_modules/.cache/shots';
fs.mkdirSync(SHOTS, { recursive: true });

export async function open({ width = 390, height = 844, scale = 1 } = {}) {
  const browser = await puppeteer.launch({
    executablePath: process.env.CHROME ?? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    headless: true, pipe: true, timeout: 15000, args: ['--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'],
  });
  const page = await browser.newPage();
  await page.setViewport({ width, height, deviceScaleFactor: scale, hasTouch: true });
  const errors = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message ?? e}`));
  page.on('console', (m) => { if (m.type() === 'error' && !/favicon|speech/i.test(m.text())) errors.push(`console: ${m.text().slice(0, 400)}`); });
  // The app must work alone: a request to any other server is an error.
  page.on('request', (r) => { if (/^(https?|wss?):/.test(r.url()) && new URL(r.url()).host !== new URL(URL_BASE).host) errors.push(`outside request: ${r.url()}`); });
  const app = {
    browser, page, errors,
    sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
    /** Visible, enabled elements with this exact accessible name (string) or pattern. */
    async find(name, timeout = 8000) {
      const re = name instanceof RegExp ? [name.source, name.flags] : null;
      const h = await page.waitForFunction((n, r) => {
        const ok = (s) => (r ? new RegExp(r[0], r[1]).test(s) : s === n);
        // The newest screen is last in the page, so search from the end.
        return [...document.querySelectorAll('[role],button,input,textarea,[aria-label]')].reverse().find((e) => {
          const b = e.getBoundingClientRect();
          return b.width > 0 && b.height > 0 && !e.closest('[aria-hidden="true"]') && e.getAttribute('aria-disabled') !== 'true' && e.checkVisibility()
            && ok((e.getAttribute('aria-label') ?? e.textContent ?? '').trim());
        });
      }, { timeout, polling: 60 }, String(name), re).catch(() => { throw new Error(`Not found: ${name}`); });
      return h.asElement();
    },
    async tap(name, timeout) { const e = await app.find(name, timeout); await e.evaluate((x) => x.scrollIntoView({ block: 'center' })); await e.evaluate((x) => x.click()); await app.sleep(120); },
    async type(name, text) { const e = await app.find(name); await e.click({ clickCount: 3 }); await page.keyboard.type(text); },
    async text(re, timeout = 8000) {
      await page.waitForFunction((s, f) => new RegExp(s, f).test(document.body.innerText), { timeout, polling: 60 }, re.source, re.flags).catch(() => { throw new Error(`No text: ${re}`); });
    },
    async at(re, timeout = 8000) { await page.waitForFunction((s) => new RegExp(s).test(location.pathname), { timeout, polling: 60 }, re.source).catch(() => { throw new Error(`Not at ${re}, but at ${page.url()}`); }); },
    async go(path) { await page.goto(URL_BASE + path, { waitUntil: 'domcontentloaded', timeout: 60000 }); },
    /** The grown-up gate opens only when the lock is held down for 2 seconds. */
    async hold(name = /Hold the lock|القفل|তালাটি|ताले/, ms = 2400) {
      const e = await app.find(name, 20000); await e.evaluate((x) => x.scrollIntoView({ block: 'center' })); const b = await e.boundingBox();
      await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down(); await app.sleep(ms); await page.mouse.up(); await app.sleep(200);
    },
    async shot(name) { await page.screenshot({ path: `${SHOTS}/${name}.png` }); },
    /** First run: language, consent, child. Labels are the English interface unless given. */
    async setUp({ nickname = 'Tuni', age = 8, learn = 'English' } = {}) {
      await app.go('/');
      await app.at(/onboarding\/language/, 60000);
      await app.tap('English');
      await app.tap('Next');
      await app.at(/onboarding$/);
      await app.tap('Next'); await app.tap('Next'); await app.tap("Let's start");
      await app.tap(/^I am the parent/);
      await app.tap('Next');
      await app.at(/profile\/create/);
      await app.type('Nickname', nickname);
      await app.tap(String(age));
      await app.tap(learn);
      await app.tap("Let's start");
      await app.at(/home/);
    },
  };
  return app;
}
