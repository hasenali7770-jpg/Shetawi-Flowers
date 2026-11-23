import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../lib/auth';
import { useOnline } from '../lib/useOnline';
import { LanguageSwitcher } from './LanguageSwitcher';
import { Logo } from './Logo';
import { ThemeToggle } from './ThemeToggle';

export function AppShell({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const { session, signOut } = useAuth();
  const online = useOnline();
  return (
    <div className="min-h-screen">
      {!online && (
        <div role="status" className="bg-warn-bg px-4 py-2 text-center text-sm text-warn">
          {t('offlineBanner')}
        </div>
      )}
      <header className="flex flex-wrap items-center gap-4 border-b border-[var(--line)] px-6 py-3">
        <div className="flex items-center gap-2">
          <Logo />
          <bdi dir="ltr" className="num text-lg">{t('appName')}</bdi>
        </div>
        <div className="ms-auto flex items-center gap-3">
          <LanguageSwitcher />
          <ThemeToggle />
          {session && (
            <button type="button" className="rounded-button px-4 text-sm text-[var(--fg-muted)]" onClick={() => void signOut()}>
              {t('authSignOut')}
            </button>
          )}
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-6 py-8">{children}</main>
    </div>
  );
}
