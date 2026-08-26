import React, { useState } from 'react';
import { Helmet } from 'react-helmet';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import Seo from '@/components/Seo';

const LOGO =
  'https://horizons-cdn.hostinger.com/a2b0fdcf-8cb1-4942-bcbb-f8bb21bff15e/edeafdf37514cf8fb4f088854f008f5c.png';

function LoginPage() {
  const { t } = useLanguage();
  const { login, signup } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = new URLSearchParams(location.search).get('redirect') || '/bouquet';

  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (mode === 'login') {
        await login(email, password);
      } else {
        await signup(email, password, { name: name || undefined });
      }
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(err?.response?.message || err?.message || 'Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Helmet>
        <title>{t.brand} | {mode === 'login' ? t.bouquet.login : t.bouquet.login}</title>
        <meta name="description" content={t.bouquet.loginToSave} />
      </Helmet>
      <Seo title={`${t.brand} | ${t.bouquet.login}`} description={t.bouquet.loginToSave} siteName={t.brand} type="website" />

      <section className="section-rail flex min-h-[80dvh] items-center justify-center py-16">
        <div className="w-full max-w-md rounded-3xl border border-border bg-card p-7 shadow-sm sm:p-9">
          <div className="mb-7 flex flex-col items-center text-center">
            <img src={LOGO} alt={t.brand} className="h-14 w-14 rounded-full object-cover ring-1 ring-border" width={56} height={56} />
            <h1 className="mt-4 font-display text-3xl">{mode === 'login' ? t.bouquet.login : t.bouquet.login}</h1>
            <p className="mt-2 text-sm text-muted-foreground">{t.bouquet.loginToSave}</p>
          </div>

          <form onSubmit={submit} className="space-y-4">
            {mode === 'signup' && (
              <div className="space-y-2">
                <label htmlFor="name" className="text-sm text-muted-foreground">{t.bouquet.savePrompt}</label>
                <input
                  id="name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="h-12 w-full rounded-xl border border-input bg-background px-4 text-sm outline-none focus:ring-2 focus:ring-ring"
                />
              </div>
            )}
            <div className="space-y-2">
              <label htmlFor="email" className="text-sm text-muted-foreground">Email</label>
              <input
                id="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="h-12 w-full rounded-xl border border-input bg-background px-4 text-sm outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
            <div className="space-y-2">
              <label htmlFor="password" className="text-sm text-muted-foreground">Password</label>
              <input
                id="password"
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="h-12 w-full rounded-xl border border-input bg-background px-4 text-sm outline-none focus:ring-2 focus:ring-ring"
              />
            </div>

            {error && <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}

            <button
              type="submit"
              disabled={loading}
              className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-full bg-primary text-base font-medium text-primary-foreground transition-transform active:scale-[0.99] disabled:opacity-60"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              {mode === 'login' ? t.bouquet.login : t.bouquet.login}
            </button>
          </form>

          <div className="mt-6 text-center text-sm text-muted-foreground">
            <button
              type="button"
              onClick={() => { setMode(mode === 'login' ? 'signup' : 'login'); setError(''); }}
              className="font-medium text-primary hover:underline"
            >
              {mode === 'login' ? t.bouquet.login : t.bouquet.login}
            </button>
          </div>

          <div className="mt-6 text-center">
            <Link to="/bouquet" className="text-xs text-muted-foreground hover:underline">← {t.success.back}</Link>
          </div>
        </div>
      </section>
    </>
  );
}

export default LoginPage;
