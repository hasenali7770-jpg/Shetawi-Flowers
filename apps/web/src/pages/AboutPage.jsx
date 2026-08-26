import React from 'react';
import { Helmet } from 'react-helmet';
import { Link } from 'react-router-dom';
import Reveal from '@/components/Reveal';
import Seo from '@/components/Seo';
import { useLanguage } from '@/contexts/LanguageContext';

const IMG = 'https://images.hostinger.com/1a9f4fc1-3b3d-4cb3-9a52-1c9ee5a0d9f0.png';
const LOGO =
  'https://horizons-cdn.hostinger.com/a2b0fdcf-8cb1-4942-bcbb-f8bb21bff15e/edeafdf37514cf8fb4f088854f008f5c.png';

function AboutPage() {
  const { t } = useLanguage();

  return (
    <>
      <Helmet>
        <title>
          {t.about.title} | Shetawi Flowers
        </title>
        <meta name="description" content={t.about.body} />
      </Helmet>
      <Seo title={`${t.about.title} | Shetawi Flowers`} description={t.about.body} image={IMG} siteName="Shetawi Flowers" />

      <section className="relative min-h-[50dvh] overflow-hidden">
        <img src={IMG} alt="" className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-[hsl(70_18%_10%/0.65)]" />
        <div className="relative section-rail flex min-h-[50dvh] items-end pb-14 pt-28">
          <div>
            <p className="text-xs uppercase tracking-[0.3em] text-[hsl(42_40%_72%)]">{t.about.title}</p>
            <h1 className="mt-4 max-w-2xl font-display text-4xl text-white sm:text-6xl">{t.about.heading}</h1>
          </div>
        </div>
      </section>

      <section className="section-rail grid items-center gap-12 py-20 lg:grid-cols-2">
        <Reveal>
          <img src={LOGO} alt={t.brand} className="mx-auto w-full max-w-sm object-contain" loading="lazy" />
        </Reveal>
        <Reveal delay={0.1}>
          <p className="text-lg leading-9 text-muted-foreground">{t.about.body}</p>
          <p className="mt-6 text-base leading-8 text-muted-foreground">{t.hero.subtitle}</p>
          <div className="mt-10 flex flex-wrap gap-3">
            <Link to="/store" className="btn-primary">
              {t.hero.shop}
            </Link>
            <a href="tel:+9647700000000" className="btn-outline">
              {t.nav.call}
            </a>
          </div>
        </Reveal>
      </section>
    </>
  );
}

export default AboutPage;
