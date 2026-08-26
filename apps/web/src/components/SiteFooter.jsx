import React from 'react';
import { Link } from 'react-router-dom';
import { useLanguage } from '@/contexts/LanguageContext';

const LOGO =
  'https://horizons-cdn.hostinger.com/a2b0fdcf-8cb1-4942-bcbb-f8bb21bff15e/edeafdf37514cf8fb4f088854f008f5c.png';

const SiteFooter = () => {
  const { t } = useLanguage();
  const year = new Date().getFullYear();

  return (
    <footer className="mt-auto border-t border-border bg-[hsl(var(--olive-deep))] text-[hsl(48_25%_94%)]">
      <div className="section-rail grid gap-10 py-14 sm:grid-cols-2 lg:grid-cols-4">
        <div className="sm:col-span-2 lg:col-span-1">
          <div className="flex items-center gap-3">
            <img src={LOGO} alt={t.brand} className="h-14 w-14 rounded-full object-cover ring-1 ring-white/15" width={56} height={56} loading="lazy" />
            <div>
              <p className="font-display text-2xl">{t.brand}</p>
              <p className="text-[10px] uppercase tracking-[0.28em] text-white/55">{t.brandEn}</p>
            </div>
          </div>
          <p className="mt-5 max-w-xs text-sm leading-7 text-white/70">{t.footer.tagline}</p>
        </div>

        <div>
          <p className="text-xs uppercase tracking-[0.22em] text-white/50">{t.footer.links}</p>
          <ul className="mt-4 space-y-2.5 text-sm">
            <li><Link to="/" className="text-white/80 transition hover:text-white">{t.nav.home}</Link></li>
            <li><Link to="/store" className="text-white/80 transition hover:text-white">{t.nav.store}</Link></li>
            <li><Link to="/about" className="text-white/80 transition hover:text-white">{t.nav.about}</Link></li>
          </ul>
        </div>

        <div>
          <p className="text-xs uppercase tracking-[0.22em] text-white/50">{t.footer.contact}</p>
          <ul className="mt-4 space-y-2.5 text-sm text-white/80">
            <li>
              <a href="tel:+9647700000000" className="transition hover:text-white">+964 770 000 0000</a>
            </li>
            <li>
              <a href="mailto:hello@shetawiflowers.com" className="transition hover:text-white">hello@shetawiflowers.com</a>
            </li>
          </ul>
        </div>

        <div className="lg:text-end">
          <Link to="/store" className="inline-flex min-h-[48px] items-center rounded-full bg-primary px-6 text-sm font-medium text-primary-foreground transition hover:brightness-110">
            {t.hero.shop}
          </Link>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="section-rail flex flex-col gap-2 py-5 text-xs text-white/45 sm:flex-row sm:items-center sm:justify-between">
          <span>© {year} {t.brand}. {t.footer.rights}</span>
          <span className="tracking-[0.2em] uppercase">{t.brandEn}</span>
        </div>
      </div>
    </footer>
  );
};

export default SiteFooter;
