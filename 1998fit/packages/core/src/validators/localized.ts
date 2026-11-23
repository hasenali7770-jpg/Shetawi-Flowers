import { z } from 'zod';

export const LOCALES = ['ar', 'en', 'ckb'] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = 'ar';
export const RTL_LOCALES: ReadonlySet<Locale> = new Set(['ar', 'ckb']);
export const isRtl = (l: Locale) => RTL_LOCALES.has(l);

/** { ar: string (required), en: string|null, ckb: string|null } */
export const LocalizedText = z
  .object({
    ar: z.string().trim().min(1).max(2000),
    en: z.string().trim().min(1).max(2000).nullable().default(null),
    ckb: z.string().trim().min(1).max(2000).nullable().default(null),
  })
  .strict();
export type LocalizedText = z.infer<typeof LocalizedText>;

/** Fallback chain: requested → ar → en (section 8). */
export function pickLocalized(text: Partial<Record<Locale, string | null>> | null | undefined, locale: Locale): string | null {
  if (!text) return null;
  return text[locale] ?? text.ar ?? text.en ?? null;
}

/** Parse Accept-Language → best supported locale. */
export function resolveLocale(header: string | null | undefined, fallback: Locale = DEFAULT_LOCALE): Locale {
  if (!header) return fallback;
  const ranked = header
    .split(',')
    .map((part) => {
      const [tag, ...params] = part.trim().split(';');
      const q = params.find((p) => p.trim().startsWith('q='));
      return { tag: (tag ?? '').toLowerCase(), q: q ? Number(q.split('=')[1]) : 1 };
    })
    .filter((x) => x.tag && !Number.isNaN(x.q))
    .sort((a, b) => b.q - a.q);
  for (const { tag } of ranked) {
    const base = tag.split('-')[0] as Locale;
    if ((LOCALES as readonly string[]).includes(base)) return base;
  }
  return fallback;
}
