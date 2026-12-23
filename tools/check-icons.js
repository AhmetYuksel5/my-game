// Bir simge setini denetler: node tools/check-icons.js art/icon-sets/<tarz>
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { CARDS, STATS } from '../public/cards.js';

const dir = process.argv[2];
const expected = [...Object.keys(STATS).map((k) => `stat-${k}.svg`), ...Object.keys(CARDS).map((k) => `card-${k}.svg`)];
const found = readdirSync(dir).filter((f) => f.endsWith('.svg'));
const problems = [
  ...expected.filter((f) => !found.includes(f)).map((f) => `eksik: ${f}`),
  ...found.filter((f) => !expected.includes(f)).map((f) => `fazla: ${f}`),
];
for (const f of found) {
  const svg = readFileSync(join(dir, f), 'utf8');
  if (!/^<svg[^>]*xmlns="http:\/\/www\.w3\.org\/2000\/svg"[^>]*viewBox="0 0 64 64"/.test(svg)) problems.push(`${f}: xmlns/viewBox hatalı`);
  if (/<(script|image|foreignObject|text|style)\b|\son\w+=|href="(?!#)/i.test(svg)) problems.push(`${f}: yasak öğe`);
  if (svg.length > 6000) problems.push(`${f}: 6000 karakterden büyük`);
}
console.log(problems.length ? problems.join('\n') : `Tamam: ${found.length} simge`);
process.exitCode = problems.length ? 1 : 0;
