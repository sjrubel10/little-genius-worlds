// Turns src/localization/strings.txt (one row per key, four languages side by side)
// into the bn/en/ar/hi JSON files that i18next loads.
const fs = require('fs');
const path = require('path');
const dir = path.join(__dirname, '../src/localization');
const langs = ['bn', 'en', 'ar', 'hi'];
const out = { bn: {}, en: {}, ar: {}, hi: {} };

const rows = fs.readFileSync(path.join(dir, 'strings.txt'), 'utf8').split(/\r?\n/);
for (const row of rows) {
  if (!row.trim() || row.startsWith('#')) continue;
  const cells = row.split('|').map((s) => s.trim());
  if (cells.length !== 5 || cells.some((c) => !c)) throw new Error('Bad row: ' + row);
  if (out.en[cells[0]]) throw new Error('Duplicate key: ' + cells[0]);
  langs.forEach((l, i) => (out[l][cells[0]] = cells[i + 1]));
}
for (const l of langs) fs.writeFileSync(path.join(dir, `${l}.json`), JSON.stringify(out[l], null, 1) + '\n');
console.log(`${Object.keys(out.en).length} strings x ${langs.length} languages`);
