const ARABIC_INDIC = '٠١٢٣٤٥٦٧٨٩';
const EXT_ARABIC_INDIC = '۰۱۲۳۴۵۶۷۸۹';

/** Convert Arabic-Indic and Extended Arabic-Indic (Persian/Kurdish) digits to ASCII. */
export function toWesternDigits(s: string): string {
  return s.replace(/[٠-٩۰-۹]/g, (c) => {
    const i = ARABIC_INDIC.indexOf(c);
    return String(i >= 0 ? i : EXT_ARABIC_INDIC.indexOf(c));
  });
}

export function toArabicIndicDigits(s: string): string {
  return s.replace(/[0-9]/g, (c) => ARABIC_INDIC[Number(c)]!);
}
