import { toWesternDigits } from '../text/digits';

export interface ParsedReps {
  repsMin: number;
  repsMax: number | null;
  timeSecMin: number | null;
  timeSecMax: number | null;
  perSide: boolean;
}

const SECONDS_WORDS = /(ثانية|ثواني|ثوان|sec|secs|seconds|s|چرکە)\s*$/i;
const PER_SIDE_WORDS = /(لكل\s+(رجل|يد|جهة|جانب)|per\s+(leg|side|arm)|each\s+(leg|side|arm))\s*$/i;

/** Parses seed rep strings: "8–10", "10", "30–45 ثانية", "10 لكل رجل". Returns null if unparseable. */
export function parseRepString(raw: string): ParsedReps | null {
  let s = toWesternDigits(raw ?? '').trim();
  let perSide = false;
  let isTime = false;
  if (PER_SIDE_WORDS.test(s)) {
    perSide = true;
    s = s.replace(PER_SIDE_WORDS, '').trim();
  }
  if (SECONDS_WORDS.test(s)) {
    isTime = true;
    s = s.replace(SECONDS_WORDS, '').trim();
  }
  const m = /^(\d{1,3})(?:\s*[-–—]\s*(\d{1,3}))?$/.exec(s);
  if (!m) return null;
  const a = Number(m[1]);
  const b = m[2] !== undefined ? Number(m[2]) : null;
  if (b !== null && b < a) return null;
  if (isTime) return { repsMin: 0, repsMax: null, timeSecMin: a, timeSecMax: b, perSide };
  return { repsMin: a, repsMax: b, timeSecMin: null, timeSecMax: null, perSide };
}
