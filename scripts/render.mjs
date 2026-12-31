// Draws assets/*.svg and writes README.md from data/config.json and data/stats.json.
//
// Every picture comes in three versions: wide for light pages, wide for dark pages, and a narrow one
// for phones, which switches between light and dark by itself.
//
// Usage: node scripts/render.mjs
import { mkdirSync, readFileSync, readdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { esc, pen, r1, width, wrap } from './type.mjs';
import { MOUTH, TAIL_PIVOT, cloudfish, puff } from './cloud.mjs';
import { PORTRAITS } from './fish.mjs';

const at = (p) => new URL(`../${p}`, import.meta.url);
const read = (p) => readFileSync(at(p), 'utf8');
const cfg = JSON.parse(read('data/config.json'));
const stats = JSON.parse(read('data/stats.json'));
const logos = JSON.parse(read('data/logos.json'));

const WIDE = 846; // the README column on a desktop
const NARROW = 400;

// ---------- colors ----------
const COLORS = {
  light: { ink: '#14323e', text: '#3b535e', soft: '#5f7782', rule: '#cddade', body: '#eef5f6', fin: '#cfe0e4', page: '#ffffff', koi: '#e4572e', koiDeep: '#b93f1a' },
  dark: { ink: '#dcebef', text: '#a9bdc5', soft: '#8499a2', rule: '#2c3f48', body: '#15262d', fin: '#24404a', page: '#0d1117', koi: '#ff7d52', koiDeep: '#ff9b78' },
};
const paint = (c) =>
  `.ink{fill:${c.ink}}.text{fill:${c.text}}.soft{fill:${c.soft}}.link{fill:${c.koiDeep}}` +
  `.cloud,.line,.body,.fin,.white{stroke:${c.ink}}.hatch{stroke:${c.ink}}.rule{stroke:${c.rule}}` +
  `.body{fill:${c.body}}.fin{fill:${c.fin}}.white{fill:${c.page}}.paper{stroke:${c.page}}` +
  `.accent{stroke:${c.koi}}.koi{fill:${c.koi}}.chip{stroke:${c.rule}}`;
const SHARED =
  '.cloud,.line,.hatch,.accent,.paper,.rule,.chip{fill:none;stroke-linecap:round;stroke-linejoin:round}.body,.fin,.white{stroke-linejoin:round}' +
  '.hatch{opacity:.75}';

/** Wraps a drawing. `mode` is light, dark, or narrow (which follows the reader's own setting). */
function svg({ w, h, mode, css = '', body, ink }) {
  const colors = mode === 'narrow'
    ? `${paint(COLORS.light)}.night{display:none}@media (prefers-color-scheme:dark){${paint(COLORS.dark)}.day{display:none}.night{display:inline}}`
    : paint(COLORS[mode]);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${r1(h)}" viewBox="0 0 ${w} ${r1(h)}"><style>${SHARED}${colors}${css}</style>${ink ? ink.defs() : ''}${body}</svg>\n`;
}
/** Anything engraved needs its own night version, because the thick lines move to the lit side. */
const engraved = (mode, make) => (mode === 'narrow' ? `<g class="day">${make(false)}</g><g class="night">${make(true)}</g>` : make(mode === 'dark'));
const move = (x, y, body, s = 1) => `<g transform="translate(${r1(x)} ${r1(y)})${s === 1 ? '' : ` scale(${s})`}">${body}</g>`;

// ---------- output ----------
mkdirSync(at('assets'), { recursive: true });
const written = new Set();
const save = (name, text) => {
  writeFileSync(at(`assets/${name}`), text);
  written.add(name);
};
/** Draws all three versions and returns the HTML that picks between them. */
function picture(name, alt, make, url) {
  for (const mode of ['light', 'dark', 'narrow']) save(`${name}-${mode}.svg`, make(mode));
  const img =
    `<picture><source media="(max-width: 600px)" srcset="assets/${name}-narrow.svg"><source media="(prefers-color-scheme: dark)" srcset="assets/${name}-dark.svg">` +
    `<img src="assets/${name}-light.svg" alt="${esc(alt)}" width="100%"></picture>`;
  return url ? `  <a href="${esc(url)}">${img}</a>` : `  ${img}`;
}

// ---------- the scene: fishing for a cloud, with a network cable, from the top of the rack ----------
const RACK = { x: 214, y: 238, w: 88, h: 112 };
const GROUND = RACK.y + RACK.h;
const TIP = [112, 197]; // of the rod
const FISH = { x: 0, y: 6 };
const RISE = 5; // how far the cloud drifts up and down

function rack() {
  const { x, y, w, h } = RACK;
  const left = x + 8, wide = w - 16;
  let lines = '', ports = '', leds = '';
  const unit = (top, tall) => (lines += `M${left} ${top}h${wide}v${tall}h-${wide}z`);
  const led = (cx, cy, n) => (leds += `<circle class="${n % 3 === 0 ? 'koi' : 'ink'} led" style="animation-delay:-${(n * 0.77) % 4}s" cx="${cx}" cy="${cy}" r="1.5"/>`);
  unit(y + 8, 13);
  for (let i = 0; i < 9; i++) ports += `M${left + 5 + i * 6.3} ${y + 12.5}h3.4v4h-3.4z`;
  unit(y + 24, 13);
  for (let i = 0; i < 6; i++) ports += `M${left + 5 + i * 6.3} ${y + 28.5}h3.4v4h-3.4z`;
  for (let i = 0; i < 4; i++) led(left + 48 + i * 5.4, y + 30.5, i);
  for (let s = 0; s < 3; s++) {
    const top = y + 40 + s * 17;
    unit(top, 14);
    lines += `M${left + 6} ${top + 4.5}h34M${left + 6} ${top + 9.5}h34`;
    led(left + 52, top + 7, s * 2 + 4);
    led(left + 58, top + 7, s * 2 + 5);
    led(left + 64, top + 7, s * 2 + 9);
  }
  unit(y + 91, 14);
  lines += `M${left + 48} ${y + 95}v6M${left + 53} ${y + 95}v6M${left + 58} ${y + 95}v6M${left + 63} ${y + 95}v6M${left + 7} ${y + 98}h26`;
  return `<rect class="body" stroke-width="2.2" x="${x}" y="${y}" width="${w}" height="${h}" rx="2.5"/><path class="line" stroke-width="1.1" d="${lines}"/><path class="ink" d="${ports}"/>${leds}`;
}

function angler() {
  // Sits on the rack's left corner, facing left.
  const [x, y] = [RACK.x + 12, RACK.y];
  const reel = [x - 17, y - 21];
  return (
    `<path class="line" stroke-width="2" d="M${x - 6} ${y - 14}L${reel[0]} ${reel[1]}Q${TIP[0] + 46} ${TIP[1] + 12} ${TIP[0]} ${TIP[1]}"/>` +
    move(x, y,
      '<path class="line" stroke-width="6.4" d="M9-5L-11-4.5L-13 17"/><path class="line" stroke-width="6.4" d="M9-5L-6-4L-5 19"/>' +
      '<path class="line" stroke-width="4.6" d="M-13.5 19L-19.5 19.6M-5 21L-11.5 22.4"/>' +
      '<path class="ink" d="M4-34C10-38.5 18-36 19.5-29C21.500-20 21-8 18.5-1.4L3-1.4C1.500-10 1-27 4-34Z"/>' +
      '<path class="line" stroke-width="5" d="M10.500-29.5L-2-19.5L-15-21.4"/>' +
      '<path class="line" stroke-width="5" d="M10.5-39L11.5-32"/><circle class="ink" cx="8.4" cy="-43.6" r="7.4"/>' +
      '<path class="ink" d="M.8-45.4C.4-54.6 15.6-55.6 16-44.6L.6-44.4-6-43.4C-7.6-43.4-7.4-45.4-6-45.6Z"/>') +
    `<circle class="koi" cx="${reel[0] + 5}" cy="${reel[1] + 7.5}" r="4.4"/>`
  );
}

function scene(mode) {
  const mouth = [FISH.x + MOUTH[0], FISH.y + MOUTH[1]];
  const [tx, ty] = TIP;
  const port = [RACK.x + 21, RACK.y + 30.5];
  const reel = [RACK.x + 0, RACK.y - 13];
  const cable = `M${tx} ${ty}C${tx - 34} ${ty + 26} ${mouth[0] + 14} ${ty + 22} ${mouth[0] - 1} ${mouth[1] + 13}`;
  let ground = '';
  for (const [dy, a, b] of [[7, 196, 330], [13, 206, 318], [19, 220, 306], [25, 236, 290]]) ground += `M${a} ${GROUND + dy}H${b}`;
  return (
    engraved(mode, (glow) => move(330, 206, puff({ glow, w: 78, seed: 5 })) + move(18, 262, puff({ glow, w: 104, seed: 12 }))) +
    // The cable stretches from the rod's tip while its other end rises and falls with the fish.
    `<g class="cable"><path class="accent" stroke-width="2.4" d="${cable}"/></g>` +
    `<g class="drift">${move(FISH.x, FISH.y, engraved(mode, (glow) => cloudfish({ glow })))}` +
    `<g transform="translate(${mouth[0]} ${mouth[1] + 6}) rotate(-12)"><path class="koi" d="M-4-7h8v11l-1.6 4h-4.8L-4 4z"/><path class="paper" stroke-width="1" d="M-2-5v3.500M0-5v3.500M2-5v3.500"/></g></g>` +
    rack() +
    `<path class="accent" stroke-width="2.2" d="M${port[0]} ${port[1]}C${port[0] - 6} ${port[1] + 30} ${RACK.x - 26} ${port[1] + 26} ${RACK.x - 22} ${RACK.y + 6}S${reel[0] - 8} ${reel[1] + 8} ${reel[0]} ${reel[1]}"/>` +
    angler() +
    `<path class="rule" stroke-width="1.5" d="${ground}"/>`
  );
}
const SCENE_CSS = (() => {
  // Both ends of the cable stay attached: the fish moves by RISE, and the cable stretches to match.
  const drop = FISH.y + MOUTH[1] + 13 - TIP[1];
  return (
    `.drift{animation:drift 9s ease-in-out infinite alternate}.cable{transform-origin:${TIP[0]}px ${TIP[1]}px;animation:stretch 9s ease-in-out infinite alternate}` +
    `.tail{transform-origin:${TAIL_PIVOT[0]}px ${TAIL_PIVOT[1]}px;animation:swing 4.5s ease-in-out infinite alternate}.led{animation:blink 4s steps(1) infinite}` +
    `@keyframes drift{to{transform:translateY(${-RISE}px)}}@keyframes stretch{to{transform:scaleY(${((drop - RISE) / drop).toFixed(4)})}}` +
    '@keyframes swing{from{transform:skewY(-3deg) scaleX(1)}to{transform:skewY(4deg) scaleX(.95)}}@keyframes blink{0%,62%{opacity:1}64%,70%{opacity:.2}72%{opacity:1}86%{opacity:.2}90%{opacity:1}}' +
    '@media (prefers-reduced-motion:reduce){.drift,.cable,.tail,.led{animation:none}}'
  );
})();

function hero(mode) {
  const ink = pen();
  const narrow = mode === 'narrow';
  const W = narrow ? NARROW : WIDE;
  let out = '';
  const size = narrow ? 98 : 114;
  let y = narrow ? 80 : 118;
  out += ink.write('roman', size, cfg.name, narrow ? -3 : -4, y, 'ink');
  y += narrow ? 48 : 56;
  for (const line of cfg.tagline) {
    out += ink.write('italic', narrow ? 28 : 29, line, 0, y, 'ink');
    y += narrow ? 32 : 33;
  }
  y += 14;
  for (const line of wrap('sans', 17.5, cfg.intro, narrow ? 392 : 366)) {
    out += ink.write('sans', 17.5, line, 0, y, 'text');
    y += 23.5;
  }
  const h = narrow ? y + 362 : GROUND + 34;
  const [sx, sy] = narrow ? [0, y - 4] : [440, 0];
  out += move(sx, sy, scene(mode));
  out += `<path class="rule" stroke-width="1.5" d="M0 ${sy + GROUND}H${W}"/>`;
  return svg({ w: W, h: narrow ? sy + GROUND + 34 : h, mode, css: SCENE_CSS, body: out, ink });
}

// ---------- headings ----------
const heading = (title, text) => (mode) => {
  const ink = pen();
  const narrow = mode === 'narrow';
  const W = narrow ? NARROW : WIDE;
  const size = narrow ? 32 : 36;
  let y = narrow ? 52 : 58;
  let out = '';
  for (const line of wrap('italic', size, title, W - 6)) {
    out += ink.write('italic', size, line, 0, y, 'ink');
    y += size + 3;
  }
  y += 25 - size;
  for (const line of wrap('sans', 17, text, narrow ? 396 : 620)) {
    out += ink.write('sans', 17, line, 0, y, 'text');
    y += 22.5;
  }
  return svg({ w: W, h: y + 2, mode, body: out, ink });
};

// ---------- one project ----------
/** "Kotlin for Android", but "Terraform, Ansible". */
const madeOf = (made) => made.reduce((a, b) => (b.startsWith('for ') ? `${a} ${b}` : `${a}, ${b}`));
const starsOf = (repo) => stats.stars?.[repo];
const starText = (repo) => (starsOf(repo) === undefined ? '' : `, ${starsOf(repo)} ${starsOf(repo) === 1 ? 'star' : 'stars'}`);
/** The number of stars and a star, ending at x. */
function starCount(ink, repo, x, y) {
  const n = starsOf(repo);
  if (n === undefined) return '';
  const points = Array.from({ length: 10 }, (_, i) => {
    const r = i % 2 ? 3.3 : 7.2, a = (i * Math.PI) / 5 - Math.PI / 2;
    return `${r1(x - 8 + r * Math.cos(a))} ${r1(y - 5.2 + r * Math.sin(a))}`;
  });
  return ink.write('medium', 18, n < 1000 ? String(n) : `${r1(n / 1000)}k`, x - 21, y, 'ink', 'end') + `<path class="accent" stroke-width="1.6" d="M${points.join('L')}Z"/>`;
}
/** A picture from the data folder, as large as fits in a square of `size`, centered on x and y. */
function picturePart(file, x, y, size) {
  const source = read(`data/${file}`);
  const box = source.match(/viewBox="([^"]+)"/)[1];
  const [, , w0, h0] = box.split(/[ ,]+/).map(Number);
  const k = size / Math.max(w0, h0);
  const inside = source
    .slice(source.indexOf('>', source.indexOf('<svg')) + 1, source.lastIndexOf('</svg>'))
    .replace(/<title>.*?<\/title>/s, '')
    .replace(/\bid="([^"]+)"/g, 'id="part-$1"') // so they can't clash with the letters' ids
    .replace(/url\(#([^)]+)\)/g, 'url(#part-$1)')
    .replace(/>\s+</g, '><')
    .trim();
  return `<svg x="${r1(x - (w0 * k) / 2)}" y="${r1(y - (h0 * k) / 2)}" width="${r1(w0 * k)}" height="${r1(h0 * k)}" viewBox="${box}">${inside}</svg>`;
}
/** What stands to the left of a project's text: a fish, or the project's own logo. */
const emblem = ({ fish, logo }, mode) =>
  logo ? picturePart(`app-logos/${logo}`, mode === 'narrow' ? 48 : 56, 38, 62) : move(0, 8, PORTRAITS[fish](), mode === 'narrow' ? 0.86 : 1);
/** Small greyed-out labels in a row, from x to the right, with their text standing on y. */
function pills(ink, tags, x, y) {
  let out = '';
  for (const tag of tags) {
    const w = width('medium', 14.5, tag) + 20;
    out += `<rect class="chip" stroke-width="1.3" x="${r1(x)}" y="${r1(y - 16)}" width="${r1(w)}" height="22.5" rx="11.25"/>${ink.write('medium', 14.5, tag, x + 10, y, 'soft')}`;
    x += w + 6;
  }
  return out;
}
const project = ({ repo, tags = [], made, text, ...look }) => (mode) => {
  const ink = pen();
  const name = repo.split('/')[1];
  let out = '';
  if (mode === 'narrow') {
    // A phone has no room beside the name, so the tags get a line of their own.
    const down = tags.length ? 22 : 0;
    const up = tags.length ? 5 : 0;
    out += move(0, down / 2, emblem(look, mode));
    out += ink.write('roman', width('roman', 26, name) > 288 ? 24 : 26, name, 112, 38 - up, 'ink');
    out += ink.write('medium', 16, madeOf(made), 112, 61 - up, 'soft');
    out += starCount(ink, repo, NARROW, 61 - up);
    out += pills(ink, tags, 112, 83);
    let y = 96 + down;
    for (const line of wrap('sans', 17, text, 396)) {
      out += ink.write('sans', 17, line, 0, y, 'text');
      y += 22;
    }
    return svg({ w: NARROW, h: y - 2, mode, body: out, ink });
  }
  const x = 138;
  out += emblem(look, mode);
  out += ink.write('roman', 28, name, x, 36, 'ink');
  out += pills(ink, tags, x + width('roman', 28, name) + 14, 34);
  out += starCount(ink, repo, WIDE, 34);
  made.forEach((line, i) => (out += ink.write('medium', 16, line, WIDE, 59 + i * 21, 'soft', 'end')));
  let y = 61;
  for (const line of wrap('sans', 17, text, 560)) {
    out += ink.write('sans', 17, line, x, y, 'text');
    y += 22;
  }
  return svg({ w: WIDE, h: 96, mode, body: out, ink });
};

// ---------- tools ----------
/** A tool's logo, 23 pixels high, with its name beside it. */
function tool(ink, name, x, y) {
  const logo = logos[name];
  const k = logo && Math.round((23 / logo.size) * 1e4) / 1e4;
  const [left, top] = logo?.at || [0, 0]; // where the drawing starts, if not at 0 0
  return (
    (logo ? `<path class="ink" fill-rule="evenodd" transform="translate(${r1(x - left * k)} ${r1(y - 17 - top * k)}) scale(${k})" d="${logo.d}"/>` : '') +
    ink.write('sans', 18, name, x + (logo ? 34 : 0), y, 'text')
  );
}
function tools(mode) {
  const ink = pen();
  const STEP = 37;
  let out = '';
  if (mode === 'narrow') {
    let y = 24;
    for (const { name, items } of cfg.tools.groups) {
      out += ink.write('roman', 22, name, 0, y, 'ink');
      const rows = Math.ceil(items.length / 2);
      items.forEach((item, i) => (out += tool(ink, item, Math.floor(i / rows) * 200, y + 38 + (i % rows) * STEP)));
      y += 38 + rows * STEP + 16;
    }
    return svg({ w: NARROW, h: y - 38, mode, body: out, ink });
  }
  // Columns of four, each as wide as its longest name. The space left over goes between the groups.
  const ROWS = 4;
  const groups = cfg.tools.groups.map(({ name, items }) => {
    const columns = Array.from({ length: Math.ceil(items.length / ROWS) }, (_, i) => items.slice(i * ROWS, (i + 1) * ROWS));
    const widths = columns.map((column) => 34 + Math.max(...column.map((item) => width('sans', 18, item))));
    const w = Math.max(width('roman', 22, name), widths.reduce((a, b) => a + b + 34));
    return { name, columns, widths, w };
  });
  const gap = Math.min(90, (WIDE - groups.reduce((sum, g) => sum + g.w, 0)) / (groups.length - 1));
  let x = 0, deep = 0;
  for (const { name, columns, widths, w } of groups) {
    out += ink.write('roman', 22, name, x, 24, 'ink');
    let left = x;
    columns.forEach((column, i) => {
      column.forEach((item, j) => (out += tool(ink, item, left, 62 + j * STEP)));
      left += widths[i] + 34;
      deep = Math.max(deep, column.length);
    });
    x += w + gap;
  }
  return svg({ w: WIDE, h: 62 + (deep - 1) * STEP + 14, mode, body: out, ink });
}

// ---------- links and the end ----------
function chip(name, text, url) {
  for (const mode of ['light', 'dark']) {
    const ink = pen();
    const w = Math.ceil(width('italic', 20, text)) + 34;
    const words = ink.write('italic', 20, text, 17, 25, 'link');
    save(`${name}-${mode}.svg`, svg({ w, h: 38, mode, body: `<rect class="chip" stroke-width="1.5" x="1" y="1" width="${w - 2}" height="36" rx="18"/>${words}`, ink }));
  }
  return `  <a href="${esc(url)}"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/${name}-dark.svg"><img src="assets/${name}-light.svg" alt="${esc(text)}" height="38"></picture></a>`;
}
function goodbye(mode) {
  const ink = pen();
  const W = mode === 'narrow' ? NARROW : WIDE;
  const size = mode === 'narrow' ? 23 : 26;
  const out = picturePart(cfg.goodbye.fish, W / 2, 62, 104) + ink.write('italic', size, cfg.goodbye.text, W / 2, 134, 'ink', 'middle');
  return svg({ w: W, h: 156, mode, body: out, ink });
}

// ---------- README ----------
const list = (items) => new Intl.ListFormat('en-GB').format(items);
const show = (section) => section.projects.map((p) =>
  picture(p.repo.split('/')[1], `${[p.repo.split('/')[1], ...(p.tags || [])].join(', ')} (${madeOf(p.made)}${starText(p.repo)}): ${p.text}`, project(p), p.private ? undefined : `https://github.com/${p.repo}`)); // a link to a private repo is a 404
const block = (...parts) => `<p>\n${parts.flat().join('\n')}\n</p>`;


// The blog workflow writes its posts between these two comments; keep whatever is there.
const START = '<!-- BLOG-POST-LIST:START -->', END = '<!-- BLOG-POST-LIST:END -->';
let posts = '';
try {
  const old = read('README.md');
  if (old.includes(START) && old.includes(END)) posts = old.slice(old.indexOf(START) + START.length, old.indexOf(END));
} catch { /* first run */ }
const hasPosts = Boolean(posts.trim());

const parts = [
  '<!-- Made by scripts/render.mjs from data/config.json. Edit the config, not this file. -->',
  block(picture('hero', `${cfg.name}. ${cfg.tagline.join(' ')} ${cfg.intro} The drawing: someone sits on a server rack with a fishing rod. The line is an orange network cable, and a cloud shaped like a fish has taken it.`, hero, cfg.heroLink)),
  block(picture('homelab', `${cfg.homelab.title}. ${cfg.homelab.text}`, heading(cfg.homelab.title, cfg.homelab.text)), show(cfg.homelab)),
  block(picture('apps', `${cfg.apps.title}. ${cfg.apps.text}`, heading(cfg.apps.title, cfg.apps.text)), show(cfg.apps)),
  block(
    picture('tackle', `${cfg.tools.title}. ${cfg.tools.text}`, heading(cfg.tools.title, cfg.tools.text)),
    picture('tools', cfg.tools.groups.map((g) => `${g.name}: ${list(g.items)}.`).join(' '), tools)),
  hasPosts ? block(picture('posts', 'From the blog. The latest posts.', heading('From the blog', 'The latest posts.'))) : null,
  `${START}${hasPosts ? posts : '\n'}${END}`,
  `<p align="center">\n${[picture('goodbye', cfg.goodbye.alt, goodbye), '  <br>', chip('link-blog', cfg.blog.label, cfg.blog.url), ...cfg.links.map((l, i) => chip(`link-${i + 1}`, l.label, l.url))].join('\n')}\n</p>`,
];
writeFileSync(at('README.md'), `${parts.filter(Boolean).join('\n\n')}\n`);
for (const name of readdirSync(at('assets'))) if (name.endsWith('.svg') && !written.has(name)) unlinkSync(at(`assets/${name}`));
console.log(`${written.size} images`);
