import React from 'react';
import { Helmet } from 'react-helmet';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowUpRight, Sparkles } from 'lucide-react';
import ProductsList from '@/components/ProductsList';
import Reveal from '@/components/Reveal';
import Seo from '@/components/Seo';
import { useLanguage } from '@/contexts/LanguageContext';

const HERO = 'https://images.hostinger.com/bd56375b-a16e-4d88-9e7c-177dcb241473.png';
const WEDDING = 'https://images.hostinger.com/1a9f4fc1-3b3d-4cb3-9a52-1c9ee5a0d9f0.png';
const CAR = 'https://images.hostinger.com/67976693-2d89-4c71-aeb1-701b545e6151.png';
const GIFT = 'https://images.hostinger.com/50e6b0fe-c377-4d9d-a364-508ac50bd080.png';
const LOGO =
  'https://horizons-cdn.hostinger.com/a2b0fdcf-8cb1-4942-bcbb-f8bb21bff15e/edeafdf37514cf8fb4f088854f008f5c.png';

const OCCASION_KEYS = [
  { key: 'birthday', q: 'birthday', img: GIFT },
  { key: 'wedding', q: 'wedding', img: WEDDING },
  { key: 'anniversary', q: 'anniversary', img: HERO },
  { key: 'engagement', q: 'engagement', img: WEDDING },
  { key: 'graduation', q: 'graduation', img: GIFT },
  { key: 'valentine', q: 'valentine', img: HERO },
  { key: 'mothers', q: 'mother', img: WEDDING },
  { key: 'romantic', q: 'romantic', img: HERO },
  { key: 'gifts', q: 'gift', img: GIFT },
  { key: 'carDecor', q: 'car', img: CAR },
  { key: 'custom', q: 'custom', img: WEDDING },
  { key: 'luxury', q: 'luxury', img: HERO },
];

function HomePage() {
  const { t, lang } = useLanguage();

  const schema = {
    '@context': 'https://schema.org',
    '@type': 'Florist',
    name: 'Shetawi Flowers',
    alternateName: t.brand,
    description: t.hero.subtitle,
    url: typeof window !== 'undefined' ? window.location.origin : 'https://shetawiflowers.com',
    image: LOGO,
    priceRange: '$$',
    servesCuisine: undefined,
  };

  return (
    <>
      <Helmet>
        <title>Shetawi Flowers | {t.hero.title}</title>
        <meta name="description" content={t.hero.subtitle} />
        <html lang={lang} />
        <script type="application/ld+json">{JSON.stringify(schema)}</script>
      </Helmet>
      <Seo
        title={`Shetawi Flowers | ${t.hero.title}`}
        description={t.hero.subtitle}
        image={HERO}
        siteName="Shetawi Flowers"
        type="website"
      />

      {/* Hero */}
      <section className="relative min-h-[100dvh] w-full overflow-hidden">
        <img
          src={HERO}
          alt=""
          className="absolute inset-0 h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[hsl(70_18%_10%/0.88)] via-[hsl(70_18%_12%/0.45)] to-[hsl(70_18%_14%/0.25)]" />
        <div className="relative section-rail flex min-h-[100dvh] flex-col justify-end pb-16 pt-32 sm:justify-center sm:pb-24">
          <div className="max-w-3xl">
            <motion.p
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
              className="text-xs uppercase tracking-[0.35em] text-[hsl(42_40%_72%)]"
            >
              {t.hero.eyebrow}
            </motion.p>
            <motion.h1
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, delay: 0.08, ease: 'easeOut' }}
              className="mt-5 font-display text-5xl font-medium leading-[1.08] text-white sm:text-6xl lg:text-7xl"
            >
              {t.hero.title}
            </motion.h1>
            <motion.p
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.18 }}
              className="mt-6 max-w-xl text-base leading-8 text-white/75 sm:text-lg"
            >
              {t.hero.subtitle}
            </motion.p>
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.28 }}
              className="mt-10 flex flex-wrap gap-3"
            >
              <Link to="/store" className="btn-primary">
                {t.hero.shop}
              </Link>
              <Link to="/bouquet" className="btn-outline border-white/30 text-white hover:bg-white/10">
                {t.hero.bouquet}
              </Link>
              <Link to="/store?q=car" className="btn-outline border-white/30 text-white hover:bg-white/10">
                {t.hero.car}
              </Link>
              <Link to="/about" className="btn-olive">
                {t.hero.book}
              </Link>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Best sellers */}
      <section className="section-rail py-20 sm:py-28">
        <Reveal>
          <div className="mb-12 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs uppercase tracking-[0.3em] text-[hsl(var(--olive))]">{t.sections.bestSellers}</p>
              <h2 className="mt-3 font-display text-4xl sm:text-5xl">{t.sections.bestSellers}</h2>
            </div>
            <Link to="/store?sort=best" className="group inline-flex items-center gap-1 text-sm text-primary">
              {t.sections.shopAll}
              <ArrowUpRight className="h-4 w-4 transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5" />
            </Link>
          </div>
        </Reveal>
        <ProductsList limit={3} sort="best" showRating />
      </section>

      {/* Luxury split */}
      <section className="bg-[hsl(var(--olive-deep))] text-[hsl(48_25%_96%)]">
        <div className="grid lg:grid-cols-2">
          <div className="relative min-h-[320px] lg:min-h-[520px]">
            <img src={WEDDING} alt="" className="absolute inset-0 h-full w-full object-cover" loading="lazy" />
          </div>
          <div className="flex flex-col justify-center px-5 py-16 sm:px-12 lg:px-16">
            <Reveal>
              <Sparkles className="h-6 w-6 text-[hsl(42_40%_68%)]" strokeWidth={1.4} />
              <h2 className="mt-5 font-display text-4xl leading-tight sm:text-5xl">{t.sections.luxury}</h2>
              <p className="mt-5 max-w-md text-base leading-8 text-white/70">{t.about.body}</p>
              <Link to="/store?q=luxury" className="btn-primary mt-8 w-fit">
                {t.sections.viewCollection}
              </Link>
            </Reveal>
          </div>
        </div>
      </section>

      {/* New arrivals */}
      <section className="section-rail py-20 sm:py-28">
        <Reveal>
          <div className="mb-12 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs uppercase tracking-[0.3em] text-[hsl(var(--olive))]">{t.sections.newArrivals}</p>
              <h2 className="mt-3 font-display text-4xl sm:text-5xl">{t.sections.newArrivals}</h2>
            </div>
            <Link to="/store?sort=newest" className="group inline-flex items-center gap-1 text-sm text-primary">
              {t.sections.shopAll}
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          </div>
        </Reveal>
        <ProductsList limit={3} sort="newest" showRating />
      </section>

      {/* Occasions mosaic */}
      <section className="border-y border-border bg-secondary/40 paper-grain py-20 sm:py-28">
        <div className="section-rail">
          <Reveal>
            <p className="text-xs uppercase tracking-[0.3em] text-[hsl(var(--olive))]">{t.sections.occasions}</p>
            <h2 className="mt-3 max-w-xl font-display text-4xl sm:text-5xl">{t.sections.occasions}</h2>
          </Reveal>
          <div className="mt-12 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
            {OCCASION_KEYS.map((item, i) => (
              <Reveal key={item.key} delay={i * 0.04}>
                <Link
                  to={`/store?q=${encodeURIComponent(item.q)}`}
                  className="group relative block aspect-[4/5] overflow-hidden rounded-2xl bg-muted sm:aspect-[3/4]"
                >
                  <img
                    src={item.img}
                    alt=""
                    loading="lazy"
                    className="absolute inset-0 h-full w-full object-cover transition duration-700 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
                  <span className="absolute inset-x-0 bottom-0 p-4 font-display text-lg text-white sm:text-xl">
                    {t.sections[item.key]}
                  </span>
                </Link>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* Car decorations band */}
      <section className="relative overflow-hidden">
        <img src={CAR} alt="" className="absolute inset-0 h-full w-full object-cover" loading="lazy" />
        <div className="absolute inset-0 bg-[hsl(70_18%_10%/0.72)]" />
        <div className="relative section-rail flex min-h-[360px] flex-col items-start justify-center py-20">
          <Reveal>
            <h2 className="font-display text-4xl text-white sm:text-5xl">{t.sections.carDecor}</h2>
            <p className="mt-4 max-w-lg text-white/75">{t.hero.subtitle}</p>
            <Link to="/store?q=car" className="btn-primary mt-8">
              {t.sections.viewCollection}
            </Link>
          </Reveal>
        </div>
      </section>

      {/* CTA */}
      <section className="section-rail py-20 text-center sm:py-28">
        <Reveal>
          <p className="text-xs uppercase tracking-[0.35em] text-[hsl(var(--olive))]">{t.brandEn}</p>
          <h2 className="mx-auto mt-4 max-w-2xl font-display text-4xl sm:text-5xl">{t.footer.tagline}</h2>
          <div className="mt-10 flex flex-wrap justify-center gap-3">
            <Link to="/store" className="btn-primary">
              {t.hero.shop}
            </Link>
            <Link to="/about" className="btn-outline">
              {t.nav.about}
            </Link>
          </div>
        </Reveal>
      </section>
    </>
  );
}

export default HomePage;
