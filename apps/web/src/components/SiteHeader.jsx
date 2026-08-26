import React, { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { ShoppingBag, Phone, Menu, X, Moon, Sun, Globe, Shield, Package, Boxes } from 'lucide-react';
import { useTheme } from 'next-themes';
import { useCart } from '@/hooks/useCart';
import { useLanguage } from '@/contexts/LanguageContext';
import { useAuth } from '@/contexts/AuthContext';

const LOGO =
  'https://horizons-cdn.hostinger.com/a2b0fdcf-8cb1-4942-bcbb-f8bb21bff15e/edeafdf37514cf8fb4f088854f008f5c.png';

const SiteHeader = ({ onOpenCart }) => {
  const { cartItems } = useCart();
  const { t, lang, setLang, langs } = useLanguage();
  const { user } = useAuth();
  const { theme, setTheme, resolvedTheme } = useTheme();
  const [open, setOpen] = useState(false);
  const [langOpen, setLangOpen] = useState(false);
  const count = cartItems.reduce((sum, item) => sum + item.quantity, 0);
  const isDark = (resolvedTheme || theme) === 'dark';
  const isAdmin = user?.role === 'admin';

  const links = [
    { to: '/', label: t.nav.home },
    { to: '/store', label: t.nav.store },
    { to: '/bouquet', label: t.hero.bouquet },
    { to: '/about', label: t.nav.about },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-border/60 bg-background/80 backdrop-blur-md transition-colors duration-300">
      <div className="section-rail flex h-[4.5rem] items-center gap-4 sm:h-20">
        <Link to="/" className="flex shrink-0 items-center gap-2.5" onClick={() => setOpen(false)}>
          <img src={LOGO} alt={t.brand} className="h-11 w-11 rounded-full object-cover shadow-sm ring-1 ring-border sm:h-12 sm:w-12" width={48} height={48} />
          <div className="hidden leading-tight sm:block">
            <span className="block font-display text-xl tracking-wide text-foreground">{t.brand}</span>
            <span className="block text-[10px] uppercase tracking-[0.28em] text-muted-foreground">{t.brandEn}</span>
          </div>
        </Link>

        <nav className="ms-4 hidden items-center gap-7 md:flex">
          {links.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              className={({ isActive }) =>
                `text-sm tracking-wide transition-colors ${isActive ? 'text-primary' : 'text-muted-foreground hover:text-foreground'}`
              }
            >
              {link.label}
            </NavLink>
          ))}
          {isAdmin && (
            <NavLink
              to="/admin/payments"
              className={({ isActive }) =>
                `flex items-center gap-1 text-sm tracking-wide transition-colors ${isActive ? 'text-primary' : 'text-muted-foreground hover:text-foreground'}`
              }
            >
              <Shield className="h-4 w-4" strokeWidth={1.7} />
              {t.admin.dashboard}
            </NavLink>
          )}
          {isAdmin && (
            <NavLink
              to="/admin/inventory"
              className={({ isActive }) =>
                `flex items-center gap-1 text-sm tracking-wide transition-colors ${isActive ? 'text-primary' : 'text-muted-foreground hover:text-foreground'}`
              }
            >
              <Boxes className="h-4 w-4" strokeWidth={1.7} />
              {t.inventory.title}
            </NavLink>
          )}
          {user && (
            <NavLink
              to="/orders"
              className={({ isActive }) =>
                `flex items-center gap-1 text-sm tracking-wide transition-colors ${isActive ? 'text-primary' : 'text-muted-foreground hover:text-foreground'}`
              }
            >
              <Package className="h-4 w-4" strokeWidth={1.7} />
              {t.orders.title}
            </NavLink>
          )}
        </nav>

        <div className="ms-auto flex items-center gap-1.5 sm:gap-2">
          <div className="relative">
            <button
              type="button"
              onClick={() => setLangOpen((v) => !v)}
              className="flex min-h-[44px] min-w-[44px] items-center justify-center gap-1 rounded-full border border-border px-2.5 text-muted-foreground transition hover:bg-secondary hover:text-foreground"
              aria-label={t.lang.label}
            >
              <Globe className="h-4 w-4" strokeWidth={1.7} />
              <span className="hidden text-xs uppercase sm:inline">{lang}</span>
            </button>
            {langOpen && (
              <>
                <button type="button" className="fixed inset-0 z-40 cursor-default" aria-label="close" onClick={() => setLangOpen(false)} />
                <div className="absolute end-0 top-full z-50 mt-2 min-w-[9rem] overflow-hidden rounded-xl border border-border bg-card py-1 shadow-lg">
                  {langs.map((l) => (
                    <button
                      key={l.code}
                      type="button"
                      onClick={() => {
                        setLang(l.code);
                        setLangOpen(false);
                      }}
                      className={`flex w-full px-4 py-2.5 text-start text-sm transition hover:bg-secondary ${lang === l.code ? 'text-primary font-medium' : 'text-foreground'}`}
                    >
                      {l.label}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => setTheme(isDark ? 'light' : 'dark')}
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-border text-muted-foreground transition hover:bg-secondary hover:text-foreground"
            aria-label={isDark ? t.theme.light : t.theme.dark}
          >
            {isDark ? <Sun className="h-4 w-4" strokeWidth={1.7} /> : <Moon className="h-4 w-4" strokeWidth={1.7} />}
          </button>

          <a
            href="tel:+9647700000000"
            className="hidden min-h-[44px] items-center gap-2 rounded-full border border-border px-4 text-sm text-foreground transition-colors hover:bg-secondary lg:flex"
          >
            <Phone className="h-4 w-4" strokeWidth={1.7} />
            {t.nav.call}
          </a>

          <button
            type="button"
            onClick={onOpenCart}
            className="relative flex min-h-[44px] items-center gap-2 rounded-full bg-primary px-4 text-sm font-medium text-primary-foreground transition-transform active:scale-[0.98] sm:px-5"
          >
            <ShoppingBag className="h-4 w-4" strokeWidth={1.8} />
            <span className="hidden sm:inline">{t.nav.cart}</span>
            {count > 0 && (
              <span className="absolute -top-1 -start-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[hsl(var(--olive))] px-1 text-[11px] font-semibold text-white">
                {count}
              </span>
            )}
          </button>

          <button
            type="button"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-border md:hidden"
            onClick={() => setOpen((v) => !v)}
            aria-label="Menu"
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {open && (
        <div className="border-t border-border bg-background px-5 py-4 md:hidden">
          <nav className="flex flex-col gap-1">
            {links.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                onClick={() => setOpen(false)}
                className={({ isActive }) =>
                  `rounded-xl px-4 py-3 text-base ${isActive ? 'bg-secondary text-primary' : 'text-foreground'}`
                }
              >
                {link.label}
              </NavLink>
            ))}
            <Link to="/bouquet" onClick={() => setOpen(false)} className="btn-primary mt-2">
              {t.nav.book}
            </Link>
            {isAdmin && (
              <Link to="/admin/payments" onClick={() => setOpen(false)} className="btn-outline mt-2">
                <Shield className="h-4 w-4" /> {t.admin.dashboard}
              </Link>
            )}
            {isAdmin && (
              <Link to="/admin/inventory" onClick={() => setOpen(false)} className="btn-outline mt-2">
                <Boxes className="h-4 w-4" /> {t.inventory.title}
              </Link>
            )}
            {user && (
              <Link to="/orders" onClick={() => setOpen(false)} className="btn-outline mt-2">
                <Package className="h-4 w-4" /> {t.orders.title}
              </Link>
            )}
          </nav>
        </div>
      )}
    </header>
  );
};

export default SiteHeader;
