// Adds logos to data/logos.json for the tools in data/config.json that don't have one yet.
// You only need this after adding a tool:
//
//     npm install simple-icons
//     node scripts/extract-logos.mjs
//
// Simple Icons has no Loki, SOPS or OAuth2-Proxy. Those were added by hand; see data/LOGOS.txt.
import { readFileSync, writeFileSync } from 'node:fs';
import * as icons from 'simple-icons';

const OTHER_NAMES = { bash: 'gnu bash' };
const file = (p) => new URL(`../data/${p}`, import.meta.url);
const cfg = JSON.parse(readFileSync(file('config.json'), 'utf8'));
let logos = {};
try {
  logos = JSON.parse(readFileSync(file('logos.json'), 'utf8'));
} catch { /* first run */ }

for (const name of cfg.tools.groups.flatMap((g) => g.items)) {
  if (logos[name]) continue;
  const title = OTHER_NAMES[name.toLowerCase()] || name.toLowerCase();
  const icon = Object.values(icons).find((i) => i.title?.toLowerCase() === title);
  if (icon) logos[name] = { size: 24, d: icon.path };
  else console.warn(`No logo for ${name}. It will be listed by name only.`);
}
writeFileSync(file('logos.json'), `${JSON.stringify(logos, null, 1)}\n`);
console.log(`${Object.keys(logos).length} logos`);
