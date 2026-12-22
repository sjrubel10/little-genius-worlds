/**
 * Draws the app icon, Android layers, splash picture and favicon from one vector (Ellie's head).
 * Needs Edge or Chrome: set CHROME to its path if it is somewhere else.
 * Usage: node scripts/build-icons.mjs
 */
import puppeteer from 'puppeteer-core';

const STAR = 'M0 -30 L8.8 -9.6 L30.900 -7.400 L14.300 7.300 L19.100 29 L0 17.600 L-19.100 29 L-14.300 7.300 L-30.900 -7.400 L-8.800 -9.600 Z';
const ELLIE = `
  <ellipse cx="34" cy="88" rx="33" ry="40" fill="#7BA9D6"/><ellipse cx="36" cy="90" rx="21" ry="28" fill="#F7C9D8"/>
  <ellipse cx="166" cy="88" rx="33" ry="40" fill="#7BA9D6"/><ellipse cx="164" cy="90" rx="21" ry="28" fill="#F7C9D8"/>
  <circle cx="100" cy="86" r="56" fill="#9CC3E8"/>
  <g fill="none" stroke="#25324B" stroke-width="5" stroke-linecap="round"><path d="M66 86 q10 -14 20 0"/><path d="M114 86 q10 -14 20 0"/></g>
  <ellipse cx="60" cy="102" rx="9" ry="6" fill="#FF9AA8" opacity=".7"/><ellipse cx="140" cy="102" rx="9" ry="6" fill="#FF9AA8" opacity=".7"/>
  <path d="M100 92 C88 106 90 128 82 136 C76 142 66 136 70 130" fill="none" stroke="#7BA9D6" stroke-width="15" stroke-linecap="round"/>
  <path d="M102 110 h30 q-2 19 -15 19 q-13 0 -15 -19 Z" fill="#B23A48" stroke="#25324B" stroke-width="3" stroke-linejoin="round"/>
  <path d="${STAR}" transform="translate(100 20) scale(.8)" fill="#FFD54F" stroke="#F2A900" stroke-width="4" stroke-linejoin="round"/>`;
// One flat colour: Android tints it itself for themed icons.
const MONO = `
  <ellipse cx="30" cy="88" rx="29" ry="40"/><ellipse cx="170" cy="88" rx="29" ry="40"/>
  <path fill-rule="evenodd" d="M100 30 a56 56 0 1 0 0.010 0 Z M76 74 a9 9 0 1 1 -0.010 0 Z M124 74 a9 9 0 1 1 -0.010 0 Z"/>
  <path d="${STAR}" transform="translate(100 4) scale(.6)"/>`;

/** The head is about 200 x 145 units and centred on (100, 74); `fill` is the part of the width it takes. */
const picture = (art, fill, background) => {
  const w = 200 / fill;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox="${100 - w / 2} ${74 - w / 2} ${w} ${w}">
    <defs><radialGradient id="g" cx=".5" cy=".35" r=".8"><stop offset="0" stop-color="#A48CF0"/><stop offset="1" stop-color="#6B4FCB"/></radialGradient></defs>
    ${background ? `<rect x="${100 - w / 2}" y="${74 - w / 2}" width="${w}" height="${w}" fill="url(#g)"/>` : ''}${art}</svg>`;
};
const FILES = [
  ['icon', 1024, picture(ELLIE, 0.78, true)],
  // Android may crop to the middle 66 %, so the layers keep a wide margin.
  ['android-icon-foreground', 1024, picture(ELLIE, 0.58, false)],
  ['android-icon-monochrome', 1024, picture(`<g fill="#000">${MONO}</g>`, 0.58, false)],
  ['splash-icon', 1024, picture(ELLIE, 0.92, false)],
  ['favicon', 96, picture(ELLIE, 0.96, false)],
];

const browser = await puppeteer.launch({ executablePath: process.env.CHROME ?? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true, pipe: true });
const page = await browser.newPage();
for (const [name, size, svg] of FILES) {
  await page.setViewport({ width: size, height: size });
  await page.setContent(`<style>*{margin:0}html,body{height:100%;background:transparent;overflow:hidden}svg{display:block}</style>${svg}`);
  await page.screenshot({ path: `assets/${name}.png`, omitBackground: name !== 'icon' });
}
await browser.close();
