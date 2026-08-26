import React, { useMemo, useState } from 'react';
import { Helmet } from 'react-helmet';
import { useSearchParams } from 'react-router-dom';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import ProductsList from '@/components/ProductsList';
import Seo from '@/components/Seo';
import { useLanguage } from '@/contexts/LanguageContext';

function StorePage() {
  const { t } = useLanguage();
  const [params, setParams] = useSearchParams();
  const [panelOpen, setPanelOpen] = useState(false);

  const query = params.get('q') || '';
  const sort = params.get('sort') || 'newest';

  const filters = useMemo(
    () => ({
      sort,
      color: params.get('color') || 'all',
      occasion: params.get('occasion') || 'all',
      flowerType: params.get('type') || 'all',
      availability: params.get('stock') || 'all',
      roses: params.get('roses') || 'all',
      minPrice: params.get('min') ? Number(params.get('min')) * 100 : null,
      maxPrice: params.get('max') ? Number(params.get('max')) * 100 : null,
    }),
    [params, sort],
  );

  const setFilter = (key, value) => {
    const next = new URLSearchParams(params);
    if (!value || value === 'all' || value === '') next.delete(key);
    else next.set(key, value);
    setParams(next, { replace: true });
  };

  const clearAll = () => {
    setParams({}, { replace: true });
  };

  const selectClass =
    'min-h-[44px] w-full rounded-xl border border-border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring';

  const FilterFields = () => (
    <div className="space-y-5">
      <div>
        <label className="mb-2 block text-xs uppercase tracking-wider text-muted-foreground">{t.store.sort}</label>
        <select className={selectClass} value={sort} onChange={(e) => setFilter('sort', e.target.value)}>
          <option value="newest">{t.store.newest}</option>
          <option value="best">{t.store.bestSelling}</option>
          <option value="price_asc">{t.store.priceLow}</option>
          <option value="price_desc">{t.store.priceHigh}</option>
        </select>
      </div>
      <div>
        <label className="mb-2 block text-xs uppercase tracking-wider text-muted-foreground">{t.store.color}</label>
        <select className={selectClass} value={filters.color} onChange={(e) => setFilter('color', e.target.value)}>
          <option value="all">{t.store.all}</option>
          <option value="red">Red / أحمر</option>
          <option value="white">White / أبيض</option>
          <option value="pink">Pink / وردي</option>
          <option value="yellow">Yellow / أصفر</option>
          <option value="purple">Purple / بنفسجي</option>
        </select>
      </div>
      <div>
        <label className="mb-2 block text-xs uppercase tracking-wider text-muted-foreground">{t.store.occasion}</label>
        <select
          className={selectClass}
          value={filters.occasion}
          onChange={(e) => setFilter('occasion', e.target.value)}
        >
          <option value="all">{t.store.all}</option>
          <option value="wedding">{t.sections.wedding}</option>
          <option value="birthday">{t.sections.birthday}</option>
          <option value="valentine">{t.sections.valentine}</option>
          <option value="anniversary">{t.sections.anniversary}</option>
          <option value="engagement">{t.sections.engagement}</option>
          <option value="graduation">{t.sections.graduation}</option>
          <option value="mother">{t.sections.mothers}</option>
          <option value="car">{t.sections.carDecor}</option>
        </select>
      </div>
      <div>
        <label className="mb-2 block text-xs uppercase tracking-wider text-muted-foreground">{t.store.flowerType}</label>
        <select
          className={selectClass}
          value={filters.flowerType}
          onChange={(e) => setFilter('type', e.target.value)}
        >
          <option value="all">{t.store.all}</option>
          <option value="rose">Rose / جوري</option>
          <option value="tulip">Tulip / توليب</option>
          <option value="orchid">Orchid / أوركيد</option>
          <option value="peony">Peony / بيوني</option>
          <option value="lily">Lily / زنبق</option>
        </select>
      </div>
      <div>
        <label className="mb-2 block text-xs uppercase tracking-wider text-muted-foreground">{t.store.roses}</label>
        <select className={selectClass} value={filters.roses} onChange={(e) => setFilter('roses', e.target.value)}>
          <option value="all">{t.store.all}</option>
          <option value="12">12</option>
          <option value="24">24</option>
          <option value="50">50</option>
          <option value="100">100</option>
        </select>
      </div>
      <div>
        <label className="mb-2 block text-xs uppercase tracking-wider text-muted-foreground">{t.store.availability}</label>
        <select
          className={selectClass}
          value={filters.availability}
          onChange={(e) => setFilter('stock', e.target.value)}
        >
          <option value="all">{t.store.all}</option>
          <option value="in_stock">{t.store.inStock}</option>
        </select>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="mb-2 block text-xs uppercase tracking-wider text-muted-foreground">{t.store.price} min</label>
          <input
            type="number"
            min={0}
            placeholder="0"
            className={selectClass}
            defaultValue={params.get('min') || ''}
            onBlur={(e) => setFilter('min', e.target.value)}
          />
        </div>
        <div>
          <label className="mb-2 block text-xs uppercase tracking-wider text-muted-foreground">{t.store.price} max</label>
          <input
            type="number"
            min={0}
            placeholder="∞"
            className={selectClass}
            defaultValue={params.get('max') || ''}
            onBlur={(e) => setFilter('max', e.target.value)}
          />
        </div>
      </div>
      <button type="button" onClick={clearAll} className="btn-outline w-full text-sm">
        {t.store.clear}
      </button>
    </div>
  );

  return (
    <>
      <Helmet>
        <title>
          {t.store.title} | Shetawi Flowers
        </title>
        <meta name="description" content={t.store.subtitle} />
      </Helmet>
      <Seo title={`${t.store.title} | Shetawi Flowers`} description={t.store.subtitle} siteName="Shetawi Flowers" />

      <section className="border-b border-border bg-secondary/35">
        <div className="section-rail py-16 sm:py-20">
          <p className="text-xs uppercase tracking-[0.3em] text-[hsl(var(--olive))]">{t.store.title}</p>
          <h1 className="mt-4 max-w-2xl font-display text-4xl leading-tight sm:text-6xl">{t.store.heading}</h1>
          <p className="mt-5 max-w-xl text-base leading-8 text-muted-foreground">{t.store.subtitle}</p>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 start-4 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                type="search"
                value={query}
                onChange={(e) => setFilter('q', e.target.value)}
                placeholder={t.store.search}
                className="min-h-[52px] w-full rounded-full border border-border bg-background pe-4 ps-11 text-sm outline-none ring-offset-background focus:ring-2 focus:ring-ring"
              />
            </div>
            <button
              type="button"
              onClick={() => setPanelOpen(true)}
              className="btn-outline gap-2 lg:hidden"
            >
              <SlidersHorizontal className="h-4 w-4" />
              {t.store.filters}
            </button>
          </div>
        </div>
      </section>

      <section className="section-rail py-12 sm:py-16">
        <div className="grid gap-10 lg:grid-cols-[240px_1fr]">
          <aside className="hidden lg:block">
            <p className="mb-5 text-xs uppercase tracking-[0.25em] text-muted-foreground">{t.store.filters}</p>
            <FilterFields />
          </aside>
          <div>
            <ProductsList query={query} filters={filters} sort={sort} showRating />
          </div>
        </div>
      </section>

      {panelOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button type="button" className="absolute inset-0 bg-foreground/40" aria-label="close" onClick={() => setPanelOpen(false)} />
          <div className="absolute inset-y-0 end-0 w-full max-w-sm overflow-y-auto bg-background p-6 shadow-2xl">
            <div className="mb-6 flex items-center justify-between">
              <h2 className="font-display text-2xl">{t.store.filters}</h2>
              <button type="button" onClick={() => setPanelOpen(false)} className="rounded-full p-2 hover:bg-secondary" aria-label="close">
                <X className="h-5 w-5" />
              </button>
            </div>
            <FilterFields />
            <button type="button" className="btn-primary mt-6 w-full" onClick={() => setPanelOpen(false)}>
              OK
            </button>
          </div>
        </div>
      )}
    </>
  );
}

export default StorePage;
