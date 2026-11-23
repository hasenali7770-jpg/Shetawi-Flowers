// CI gate (section 10): missing key in ar or en, unused keys, placeholder mismatch, Arabic plural completeness.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { analyze, loadRaw, messagesOf, root } from './lib.mjs';

const errors = [];
const warnings = [];
const ar = messagesOf(loadRaw('ar'));
const en = messagesOf(loadRaw('en'));
const ckbRaw = loadRaw('ckb');
const ckb = messagesOf(ckbRaw);
const KEY_RE = /^[a-z][A-Za-z0-9]*$/;

for (const k of Object.keys(ar)) if (!KEY_RE.test(k)) errors.push(`invalid key name "${k}" (must be lowerCamelCase for ARB)`);
for (const k of Object.keys(ar)) if (!(k in en)) errors.push(`en: missing key ${k}`);
for (const k of Object.keys(en)) if (!(k in ar)) errors.push(`ar: missing key ${k} (present in en)`);
for (const k of Object.keys(ckb)) if (!(k in ar)) errors.push(`ckb: key ${k} not in ar`);
for (const k of Object.keys(ar)) if (!(k in ckb)) warnings.push(`ckb: missing ${k} (falls back to ar)`);

const AR_PLURALS = ['zero', 'one', 'two', 'few', 'many', 'other'];
for (const [k, arMsg] of Object.entries(ar)) {
  let base;
  try {
    base = analyze(arMsg);
  } catch (e) {
    errors.push(`ar.${k}: ICU parse error: ${e.message}`);
    continue;
  }
  for (const p of base.plurals) {
    const missing = AR_PLURALS.filter((c) => !p.categories.includes(c));
    if (missing.length) errors.push(`ar.${k}: plural "${p.arg}" missing Arabic categories: ${missing.join(', ')}`);
  }
  for (const [loc, table] of [['en', en], ['ckb', ckb]]) {
    if (!(k in table)) continue;
    let other;
    try {
      other = analyze(table[k]);
    } catch (e) {
      errors.push(`${loc}.${k}: ICU parse error: ${e.message}`);
      continue;
    }
    const a = [...base.args].sort().join(',');
    const b = [...other.args].sort().join(',');
    if (a !== b) errors.push(`${loc}.${k}: placeholders {${b}} differ from ar {${a}}`);
  }
}

// Unused keys: every key must appear literally in some app/package source.
const SCAN = ['apps/web/src', 'apps/mobile/lib', 'apps/api/src'];
const EXT = /\.(ts|tsx|dart)$/;
let corpus = '';
const walk = (dir) => {
  let entries;
  try {
    entries = readdirSync(dir);
  } catch {
    return;
  }
  for (const e of entries) {
    const p = join(dir, e);
    if (e === 'node_modules' || e === 'l10n' || e === 'generated') continue;
    if (statSync(p).isDirectory()) walk(p);
    else if (EXT.test(e)) corpus += readFileSync(p, 'utf8') + '\n';
  }
};
for (const d of SCAN) walk(join(root, d));
for (const k of Object.keys(ar)) if (!new RegExp(`\\b${k}\\b`).test(corpus)) errors.push(`unused key ${k}`);

if (ckbRaw._status === 'draft') warnings.push('ckb catalog is a machine DRAFT — needs native Sorani review (TODO(human))');
for (const w of warnings) console.warn(`warn: ${w}`);
for (const e of errors) console.error(`error: ${e}`);
console.log(`i18n check: ${Object.keys(ar).length} keys, ${errors.length} errors, ${warnings.length} warnings (scanned ${SCAN.map((s) => relative(root, join(root, s))).join(', ')})`);
if (errors.length) process.exit(1);
