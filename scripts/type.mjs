// Text as outlines. GitHub shows SVGs as plain images, and those can't load a web font, so every
// word on the page is drawn from the letter shapes in data/type.json.
import { readFileSync } from 'node:fs';

const TYPE = JSON.parse(readFileSync(new URL('../data/type.json', import.meta.url), 'utf8'));
const LIGATURES = ['ffi', 'ffl', 'ff', 'fi', 'fl'];

export const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export const r1 = (n) => Math.round(n * 10) / 10;

/** Places the letters of one line: [[glyph name, x], …] and the total width, on a 1000-unit em. */
function lay(face, text) {
  const { glyphs, kern } = TYPE[face];
  const placed = [];
  let x = 0;
  for (let i = 0; i < text.length;) {
    const lig = LIGATURES.find((l) => glyphs[l] && text.startsWith(l, i));
    const g = lig || (glyphs[text[i]] ? text[i] : '-');
    i += lig ? lig.length : 1;
    placed.push([g, x]);
    x += glyphs[g][0] + (kern[g.at(-1) + (text[i] || '')] || 0);
  }
  return { placed, width: x };
}

export const width = (face, size, text) => (lay(face, text).width * size) / 1000;

/** Breaks text into as few lines as fit in `max`, then evens them out so no word is left alone. */
export function wrap(face, size, text, max) {
  const lines = breakAt(face, size, text, max);
  let even = lines;
  for (let w = max - 6; w > max * 0.5; w -= 6) {
    const next = breakAt(face, size, text, w);
    if (next.length > lines.length) break;
    even = next;
    if (width(face, size, next.at(-1)) > w * 0.55) break;
  }
  return even;
}

function breakAt(face, size, text, max) {
  const lines = [''];
  for (const word of text.split(/ (?![^(]*\))/)) { // words in brackets stay together
    const next = lines.at(-1) ? `${lines.at(-1)} ${word}` : word;
    if (lines.at(-1) && width(face, size, next) > max) lines.push(word);
    else lines[lines.length - 1] = next;
  }
  return lines;
}

/**
 * One drawing's text. Each letter shape is stored once and reused.
 *   const ink = pen(); ink.write('roman', 24, 'Hello', x, y, 'ink'); … ink.defs()
 */
export function pen() {
  const used = new Map();
  const id = (face, g) => {
    const key = `${face}|${g}`;
    if (!used.has(key)) used.set(key, `g${used.size.toString(36)}`);
    return used.get(key);
  };
  return {
    write(face, size, text, x, y, cls, anchor = 'start') {
      const { placed, width: w } = lay(face, text);
      const left = x - (anchor === 'end' ? w : anchor === 'middle' ? w / 2 : 0) * (size / 1000);
      const letters = placed
        .filter(([g]) => g !== ' ')
        .map(([g, gx]) => `<use href="#${id(face, g)}"${gx ? ` x="${gx}"` : ''}/>`)
        .join('');
      return `<g class="${cls}" transform="translate(${r1(left)} ${r1(y)}) scale(${size / 1000})">${letters}</g>`;
    },
    defs() {
      const shapes = [...used].map(([key, i]) => {
        const [face, g] = [key.slice(0, key.indexOf('|')), key.slice(key.indexOf('|') + 1)];
        return `<path id="${i}" d="${TYPE[face].glyphs[g][1]}"/>`;
      });
      return `<defs>${shapes.join('')}</defs>`;
    },
  };
}
