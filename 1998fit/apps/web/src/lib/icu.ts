import IntlMessageFormat from 'intl-messageformat';
import type { ThirdPartyModule } from 'i18next';

/**
 * Minimal i18next `i18nFormat` module backed by intl-messageformat (ICU MessageFormat incl. all six Arabic
 * plural categories). Replaces i18next-icu, which is a no-op with i18next 25.
 */
const cache = new Map<string, IntlMessageFormat>();

export const icuFormat = {
  type: 'i18nFormat',
  init() {},
  parse(res: string, options: Record<string, unknown>, lng: string) {
    const key = `${lng}\u0000${res}`;
    let fmt = cache.get(key);
    if (!fmt) {
      try {
        fmt = new IntlMessageFormat(res, lng);
      } catch {
        return res;
      }
      cache.set(key, fmt);
    }
    try {
      return fmt.format(options) as string;
    } catch {
      return res;
    }
  },
  addLookupKeys(finalKeys: string[]) {
    return finalKeys;
  },
} as unknown as ThirdPartyModule;
