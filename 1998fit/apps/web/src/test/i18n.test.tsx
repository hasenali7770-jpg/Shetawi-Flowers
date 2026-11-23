import { render, screen } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import { act } from 'react';
import i18n, { setLocale } from '../lib/i18n';
import { LanguageSwitcher } from '../components/LanguageSwitcher';
import ar from '../locales/ar.json';
import ckb from '../locales/ckb.json';

describe('i18n & direction (section 10)', () => {
  afterEach(async () => act(() => setLocale('ar')));

  it('defaults to Arabic, RTL', () => {
    expect(document.documentElement.lang).toBe('ar');
    expect(document.documentElement.dir).toBe('rtl');
    expect(i18n.t('authSignInTitle')).toBe('تسجيل الدخول');
  });

  it('English switches to LTR instantly', async () => {
    await act(() => setLocale('en'));
    expect(document.documentElement.dir).toBe('ltr');
    expect(i18n.t('authSignInTitle')).toBe('Sign in');
  });

  it('Kurdish keeps RTL and shows Kurdish strings', async () => {
    await act(() => setLocale('ckb'));
    expect(document.documentElement.dir).toBe('rtl');
    expect(i18n.t('navHome')).toBe('سەرەکی');
  });

  it('a key missing in ckb falls back to Arabic, never the key name', async () => {
    await act(() => setLocale('ckb'));
    const key = Object.keys(ar).find((k) => !k.startsWith('_') && !(k in ckb));
    i18n.addResource('ar', 'translation', '__probe', 'نص عربي');
    expect(i18n.t('__probe')).toBe('نص عربي');
    if (key) expect(i18n.t(key)).toBe((ar as Record<string, string>)[key]);
  });

  it('Arabic plural categories render (ICU)', () => {
    expect(i18n.t('authOtpResendIn', { seconds: 0 })).toBe('يمكنك إعادة الإرسال الآن');
    expect(i18n.t('authOtpResendIn', { seconds: 2 })).toBe('إعادة الإرسال بعد ثانيتين');
    expect(i18n.t('authOtpResendIn', { seconds: 5 })).toBe('إعادة الإرسال بعد 5 ثوانٍ');
    expect(i18n.t('authOtpResendIn', { seconds: 11 })).toBe('إعادة الإرسال بعد 11 ثانية');
  });

  it('language switcher lists native names and is labelled for screen readers', () => {
    render(
      <I18nextProvider i18n={i18n}>
        <LanguageSwitcher />
      </I18nextProvider>,
    );
    const select = screen.getByLabelText('اللغة');
    expect(select).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'English' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'کوردی' })).toBeInTheDocument();
  });
});
