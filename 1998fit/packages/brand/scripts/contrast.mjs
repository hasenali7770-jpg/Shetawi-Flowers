// WCAG contrast check for token pairs used for text (section 2: ≥ 4.5:1).
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const t = JSON.parse(readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'tokens.json'), 'utf8')).color;
const lum = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const pairs = [
  ['sand', 'ink'], ['sand', 'surface'], ['sand', 'surface2'], ['muted', 'ink'], ['muted', 'surface'],
  ['ink', 'ember'], ['warn', 'warnBg'], ['success', 'ink'], ['vvipGold', 'vvipBg'], ['ink', 'sand'], ['mutedOnSand', 'sand'],
];
let failed = 0;
for (const [fg, bg] of pairs) {
  const r = ratio(t[fg], t[bg]);
  const ok = r >= 4.5;
  if (!ok) failed++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${fg} on ${bg}: ${r.toFixed(2)}:1`);
}
if (failed) process.exit(1);
