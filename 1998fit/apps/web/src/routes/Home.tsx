import { pickLocalized, type Locale } from '@1998fit/core';
import { useTranslation } from 'react-i18next';
import type { MeResponse } from '../lib/api';
import { ROLE_KEY } from '../lib/roles';

const COACH_ROLES = new Set(['HEAD_COACH', 'COACH', 'NUTRITIONIST']);
const OWNER_ROLES = new Set(['OWNER', 'MANAGER']);

export function Home({ session }: { session: MeResponse }) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language as Locale;
  const roles = new Set(session.memberships.map((m) => m.role));
  const name = session.user.displayName || session.user.phoneE164 || session.user.email || '';
  return (
    <div className="space-y-8">
      <p className="text-[var(--fg-muted)]">{t('webSignedInAs', { name })}</p>

      <section className="grid gap-4 sm:grid-cols-2">
        {[...roles].some((r) => COACH_ROLES.has(r)) && (
          <article className="rounded-hero bg-[var(--card)] p-6">
            <h2 className="text-xl">{t('webCoachWorkspace')}</h2>
            <p className="mt-2 text-sm text-[var(--fg-muted)]">{t('comingSoon')}</p>
          </article>
        )}
        {[...roles].some((r) => OWNER_ROLES.has(r)) && (
          <article className="rounded-hero bg-[var(--card)] p-6">
            <h2 className="text-xl">{t('webOwnerDashboard')}</h2>
            <p className="mt-2 text-sm text-[var(--fg-muted)]">{t('comingSoon')}</p>
          </article>
        )}
      </section>

      <section>
        <h2 className="mb-3 text-lg">{t('webYourMemberships')}</h2>
        {session.memberships.length === 0 ? (
          <p className="rounded-card bg-[var(--card)] p-6 text-[var(--fg-muted)]">{t('emptyGeneric')}</p>
        ) : (
          <ul className="space-y-2">
            {session.memberships.map((m) => (
              <li key={m.id} className="flex items-center justify-between rounded-card bg-[var(--card)] px-5 py-4">
                <span>{pickLocalized(m.organization?.name, locale) ?? m.organization?.slug}</span>
                <span className="rounded-chip bg-[var(--field)] px-3 py-1 text-sm">{t(ROLE_KEY[m.role])}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
