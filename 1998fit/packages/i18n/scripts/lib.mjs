import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse, TYPE } from '@formatjs/icu-messageformat-parser';

export const here = dirname(fileURLToPath(import.meta.url));
export const pkg = join(here, '..');
export const root = join(pkg, '..', '..');
export const LOCALES = ['ar', 'en', 'ckb'];

export function loadRaw(locale) {
  return JSON.parse(readFileSync(join(pkg, 'messages', `${locale}.json`), 'utf8'));
}
export const messagesOf = (raw) =>
  Object.fromEntries(Object.entries(raw).filter(([k]) => !k.startsWith('@') && !k.startsWith('_')));

/** Collect argument names and plural category sets from an ICU message. */
export function analyze(msg) {
  const args = new Set();
  const plurals = [];
  const walk = (nodes) => {
    for (const n of nodes) {
      if (n.type === TYPE.argument || n.type === TYPE.number || n.type === TYPE.date || n.type === TYPE.time) args.add(n.value);
      if (n.type === TYPE.plural || n.type === TYPE.select) {
        args.add(n.value);
        if (n.type === TYPE.plural) plurals.push({ arg: n.value, categories: Object.keys(n.options) });
        for (const o of Object.values(n.options)) walk(o.value);
      }
      if (n.type === TYPE.tag) walk(n.children);
    }
  };
  walk(parse(msg, { requiresOtherClause: true }));
  return { args, plurals };
}
