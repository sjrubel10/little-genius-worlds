/**
 * Google Play graphics: the 512 x 512 app icon and the 1024 x 500 feature graphic.
 * Uses the app's own icon art (assets/) and fonts, so nothing here is borrowed.
 * Usage: node scripts/store/graphics.mjs      Output: store/
 */
import fs from 'node:fs';
import puppeteer from 'puppeteer-core';

fs.mkdirSync('store', { recursive: true });
const data = (file, type) => `data:${type};base64,${fs.readFileSync(file).toString('base64')}`;
const font = (family, file) => `@font-face{font-family:${family};src:url(${data(file, 'font/ttf')})}`;
const FONTS = font('Baloo', 'node_modules/@expo-google-fonts/baloo-2/800ExtraBold/Baloo2_800ExtraBold.ttf')
  + font('BalooDa', 'node_modules/@expo-google-fonts/baloo-da-2/800ExtraBold/BalooDa2_800ExtraBold.ttf')
  + font('Bhaijaan', 'node_modules/@expo-google-fonts/baloo-bhaijaan-2/800ExtraBold/BalooBhaijaan2_800ExtraBold.ttf')
  + font('BalooDaSemi', 'node_modules/@expo-google-fonts/baloo-da-2/600SemiBold/BalooDa2_600SemiBold.ttf');
const ELLIE = data('assets/splash-icon.png', 'image/png');
const STAR = 'M0 -30 L8.8 -9.6 L30.9 -7.4 L14.3 7.3 L19.1 29 L0 17.6 L-19.1 29 L-14.3 7.3 L-30.9 -7.4 L-8.8 -9.6 Z';
const star = (x, y, s, r = 0) => `<path d="${STAR}" transform="translate(${x} ${y}) rotate(${r}) scale(${s})" fill="#FFD54F" stroke="#F2A900" stroke-width="4" stroke-linejoin="round"/>`;
const TILES = [['অ', '#E8553A'], ['A', '#2487DB'], ['১', '#18A068'], ['ب', '#E0478A'], ['क', '#E87200']];

const feature = `
<div style="width:1024px;height:500px;position:relative;overflow:hidden;background:radial-gradient(circle at 30% 35%,#A48CF0,#6B4FCB 75%)">
  <svg width="1024" height="500" style="position:absolute;inset:0">
    <path d="M0 410 Q180 350 360 400 T720 395 T1024 380 V500 H0 Z" fill="#8FD6A0"/>
    <path d="M0 450 Q220 410 470 450 T1024 440 V500 H0 Z" fill="#5DBB79"/>
    ${star(905, 70, 0.9, 12)}${star(968, 150, 0.55, -10)}${star(560, 60, 0.5, 8)}${star(70, 60, 0.6, -12)}
  </svg>
  <img src="${ELLIE}" style="position:absolute;left:24px;top:40px;width:400px;height:400px"/>
  <div style="position:absolute;left:430px;top:78px;right:40px;color:#fff;font-family:Baloo">
    <div style="font-size:66px;line-height:1;text-shadow:0 5px 0 #4A34A0">Little Genius</div>
    <div style="font-size:66px;line-height:1.05;text-shadow:0 5px 0 #4A34A0">World</div>
    <div style="font-family:BalooDaSemi;font-size:30px;margin-top:10px">খেলো • শেখো • হাসো</div>
    <div style="display:flex;gap:14px;margin-top:22px">
      ${TILES.map(([c, col]) => `<div style="width:74px;height:74px;border-radius:20px;background:#fff;border-bottom:8px solid ${col};display:flex;align-items:center;justify-content:center;font-family:BalooDa,Bhaijaan,Baloo;font-size:42px;color:${col}">${c}</div>`).join('')}
    </div>
  </div>
</div>`;
const icon = `<img src="${data('assets/icon.png', 'image/png')}" style="width:512px;height:512px;display:block"/>`;

const browser = await puppeteer.launch({ executablePath: process.env.CHROME ?? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true, pipe: true });
const page = await browser.newPage();
for (const [name, w, h, html] of [['feature-graphic', 1024, 500, feature], ['icon-512', 512, 512, icon]]) {
  await page.setViewport({ width: w, height: h });
  await page.setContent(`<style>${FONTS}*{margin:0}body{overflow:hidden}</style>${html}`);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: `store/${name}.png` });
  console.log('saved', name);
}
await browser.close();
