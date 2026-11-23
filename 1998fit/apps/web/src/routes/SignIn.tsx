import { normalizeEmail, normalizeIraqiPhone } from '@1998fit/core';
import { useEffect, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { api, ApiError } from '../lib/api';
import { useAuth } from '../lib/auth';

const RESEND_SECONDS = 60;

export function SignIn() {
  const { t } = useTranslation();
  const { signIn } = useAuth();
  const [channel, setChannel] = useState<'sms' | 'email'>('sms');
  const [target, setTarget] = useState('');
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(0);

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const id = setTimeout(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [secondsLeft]);

  async function requestCode(e?: FormEvent) {
    e?.preventDefault();
    const normalized = channel === 'sms' ? normalizeIraqiPhone(target) : normalizeEmail(target);
    if (!normalized) {
      setError(t(channel === 'sms' ? 'authInvalidPhone' : 'authInvalidEmail'));
      return;
    }
    setError(null);
    setBusy(true);
    try {
      await api('/auth/otp/request', { method: 'POST', json: { channel, target: normalized } });
      setSentTo(normalized);
      setSecondsLeft(RESEND_SECONDS);
    } catch (err) {
      setError(err instanceof ApiError ? err.problem.title : t('errorInternal'));
    } finally {
      setBusy(false);
    }
  }

  async function verify(e: FormEvent) {
    e.preventDefault();
    if (!sentTo) return;
    setBusy(true);
    setError(null);
    try {
      await signIn(sentTo, code);
    } catch (err) {
      setError(err instanceof ApiError ? err.problem.title : t('errorInternal'));
    } finally {
      setBusy(false);
    }
  }

  const field = 'w-full rounded-input bg-[var(--field)] px-4 py-2 text-[var(--fg)] placeholder:text-[var(--fg-muted)]';
  const primary = 'w-full rounded-button bg-ember px-4 font-medium text-ink disabled:opacity-60';

  return (
    <section className="mx-auto max-w-sm rounded-card bg-[var(--card)] p-6">
      {!sentTo ? (
        <form onSubmit={requestCode} className="space-y-4" noValidate>
          <h1 className="text-2xl">{t('authSignInTitle')}</h1>
          <label className="block space-y-1">
            <span className="text-sm text-[var(--fg-muted)]">{t(channel === 'sms' ? 'authPhoneLabel' : 'authEmailLabel')}</span>
            <input
              className={field}
              dir="ltr"
              inputMode={channel === 'sms' ? 'tel' : 'email'}
              autoComplete={channel === 'sms' ? 'tel' : 'email'}
              placeholder={channel === 'sms' ? t('authPhoneHint') : 'name@example.com'}
              value={target}
              onChange={(e) => setTarget(e.target.value)}
            />
          </label>
          {error && <p role="alert" className="text-sm text-warn">{error}</p>}
          <button type="submit" className={primary} disabled={busy}>
            {busy ? t('loadingLabel') : t('authSendCode')}
          </button>
          <button
            type="button"
            className="w-full text-sm text-[var(--fg-muted)] underline"
            onClick={() => {
              setChannel(channel === 'sms' ? 'email' : 'sms');
              setTarget('');
              setError(null);
            }}
          >
            {t(channel === 'sms' ? 'authUseEmail' : 'authUsePhone')}
          </button>
        </form>
      ) : (
        <form onSubmit={verify} className="space-y-4" noValidate>
          <h1 className="text-2xl">{t('authOtpTitle')}</h1>
          <p className="text-sm text-[var(--fg-muted)]">
            {/* LRI…PDI isolates keep +964… left-to-right inside Arabic/Kurdish sentences. */}
            {t('authOtpSentTo', { target: `\u2066${sentTo}\u2069` })}
          </p>
          <input
            className={`${field} num text-center text-2xl tracking-[0.5em]`}
            dir="ltr"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            aria-label={t('authOtpTitle')}
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
          />
          {error && <p role="alert" className="text-sm text-warn">{error}</p>}
          <button type="submit" className={primary} disabled={busy || code.length !== 6}>
            {busy ? t('loadingLabel') : t('authVerify')}
          </button>
          <button type="button" className="w-full text-sm text-[var(--fg-muted)]" disabled={secondsLeft > 0} onClick={() => void requestCode()}>
            {t('authOtpResendIn', { seconds: secondsLeft })}
          </button>
          <button type="button" className="w-full text-sm text-[var(--fg-muted)] underline" onClick={() => setSentTo(null)}>
            {t('retryButton')}
          </button>
        </form>
      )}
    </section>
  );
}
