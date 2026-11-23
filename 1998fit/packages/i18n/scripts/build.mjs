// Generates Flutter ARB files and web JSON from packages/i18n/messages/*.json.
// Missing ckb keys are NOT copied: runtime falls back ckb → ar (section 10).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { analyze, LOCALES, loadRaw, messagesOf, root } from './lib.mjs';

const check = process.argv.includes('--check');
const ar = loadRaw('ar');
const outputs = [];

for (const locale of LOCALES) {
  const raw = loadRaw(locale);
  const msgs = messagesOf(raw);
  // Web JSON (i18next with ICU plugin).
  outputs.push([join(root, 'apps/web/src/locales', `${locale}.json`), JSON.stringify(msgs, null, 2) + '\n']);
  // Flutter ARB. Template (ar) carries @metadata with placeholders.
  const arb = { '@@locale': locale };
  for (const [k, v] of Object.entries(msgs)) {
    arb[k] = v;
    if (locale === 'ar') {
      const meta = { ...(ar[`@${k}`] ?? {}) };
      const { args, plurals } = analyze(v);
      if (args.size) {
        meta.placeholders = Object.fromEntries(
          [...args].map((a) => [a, plurals.some((p) => p.arg === a) ? { type: 'int' } : { type: 'String' }]),
        );
      }
      if (Object.keys(meta).length) arb[`@${k}`] = meta;
    }
  }
  outputs.push([join(root, 'apps/mobile/lib/l10n', `app_${locale}.arb`), JSON.stringify(arb, null, 2) + '\n']);
}

let stale = false;
for (const [file, content] of outputs) {
  if (check) {
    if (!existsSync(file) || readFileSync(file, 'utf8') !== content) {
      console.error(`stale: ${file} — run pnpm i18n:build`);
      stale = true;
    }
  } else {
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, content);
  }
}
if (stale) process.exit(1);
if (!check) console.log(`i18n: wrote ${outputs.length} files`);
