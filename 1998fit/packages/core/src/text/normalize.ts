import { toWesternDigits } from './digits';

/**
 * Search normalisation for Arabic + Sorani Kurdish (section 10):
 * strip tashkeel + tatweel, unify alef forms, ة/ە→ه, ھ→ه, ى/ی→ي, ک→ك, lower-case Latin, collapse whitespace.
 * Must stay byte-identical to the Dart port (apps/mobile/lib/core/text/normalize.dart).
 */
export function normalizeSearch(input: string): string {
  return toWesternDigits(input)
    .replace(/[ً-ٰٟۖ-ۭ]/g, '') // tashkeel, superscript alef, Quranic marks
    .replace(/ـ/g, '') // tatweel
    .replace(/[آأإٱ]/g, 'ا') // آ أ إ ٱ → ا
    .replace(/[ةەھ]/g, 'ه') // ة ە ھ → ه
    .replace(/[ىی]/g, 'ي') // ى ی → ي
    .replace(/ک/g, 'ك') // ک → ك
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}
