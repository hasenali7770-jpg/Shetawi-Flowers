import React, { useEffect, useMemo, useState, useCallback } from 'react';
import { Helmet } from 'react-helmet';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  RotateCcw, Save, Share2, Printer, FileDown, Heart, Trash2, Loader2, LogIn, Sparkles,
} from 'lucide-react';
import { getProduct, formatCurrency } from '@/api/EcommerceApi';
import {
  CUSTOM_BOUQUET_PRODUCT_ID,
  FLOWER_TYPES, COLORS, WRAPPINGS, RIBBONS, ADDONS, RIBBON_COLOR_HEX,
  QUANTITY_PRESETS, DEFAULT_DESIGN, computeBouquetPrice,
  findFlower, findColor, findRibbon,
} from '@/data/bouquetOptions';
import { useCart } from '@/hooks/useCart';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { useInventory } from '@/hooks/useInventory';
import { useToast } from '@/hooks/use-toast';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import { Checkbox } from '@/components/ui/checkbox';
import Seo from '@/components/Seo';
import Reveal from '@/components/Reveal';
import pb from '@/lib/pocketbaseClient';

function BouquetBuilderPage() {
  const { t } = useLanguage();
  const { user, isAuthed } = useAuth();
  const { addToCart } = useCart();
  const { toast } = useToast();

  const [product, setProduct] = useState(null);
  const { byOption, refresh: refreshInventory } = useInventory();
  const [design, setDesign] = useState(DEFAULT_DESIGN);
  const [saved, setSaved] = useState([]);
  const [busy, setBusy] = useState(false);

  const variant = product?.variants?.[0] || null;
  const currencyInfo = variant?.currency_info || null;

  // Load the Custom Bouquet store product (gives a real variant_id for checkout
  // and the store currency_info for price formatting).
  useEffect(() => {
    let active = true;
    getProduct(CUSTOM_BOUQUET_PRODUCT_ID)
      .then((p) => active && setProduct(p))
      .catch(() => {});
    return () => { active = false; };
  }, []);

  // Load the user's saved designs when authenticated.
  const loadSaved = useCallback(() => {
    if (!isAuthed) { setSaved([]); return; }
    pb.collection('saved_bouquets')
      .getFullList({ sort: '-created' })
      .then(setSaved)
      .catch(() => {});
  }, [isAuthed]);

  useEffect(() => { loadSaved(); }, [loadSaved]);

  const totalCents = useMemo(() => computeBouquetPrice(design), [design]);
  const totalFormatted = useMemo(
    () => (currencyInfo ? formatCurrency(totalCents, currencyInfo) : ''),
    [totalCents, currencyInfo],
  );

  // Stock-aware caps: a customer can never design a bouquet with more flowers
  // than the shop actually holds.
  const optionStockOf = (key) => (key ? byOption[key] || null : null);
  const optionAvailable = (key) => {
    const entry = optionStockOf(key);
    if (!entry || !entry.tracked) return Infinity;
    return Math.max(0, entry.available ?? 0);
  };
  const optionSoldOut = (key) => optionAvailable(key) <= 0;

  const flowerAvailable = optionAvailable(design.flowerType);
  const maxFlowers = Number.isFinite(flowerAvailable) ? Math.min(100, flowerAvailable) : 100;

  const flower = findFlower(design.flowerType);
  const color = findColor(design.color);
  const ribbon = findRibbon(design.ribbon);
  const flowerLabel = t.bouquet.flowerLabels[design.flowerType];
  const colorLabel = t.bouquet.colorLabels[design.color];
  const wrappingLabel = t.bouquet.wrappingLabels[design.wrapping];
  const ribbonLabel = t.bouquet.ribbonLabels[design.ribbon];

  const set = (patch) => setDesign((d) => ({ ...d, ...patch }));

  // Keep the design honest when stock moves under the customer's feet
  // (someone else buys the last stems while this page is open).
  useEffect(() => {
    if (design.quantity > maxFlowers) {
      setDesign((d) => ({ ...d, quantity: Math.max(1, maxFlowers) }));
    }
  }, [maxFlowers, design.quantity]);

  const summaryText = useMemo(() => {
    const parts = [
      `${design.quantity} ${flowerLabel}`,
      colorLabel,
      wrappingLabel,
      design.ribbon !== 'none' ? `${ribbonLabel} (${t.bouquet.ribbonColorLabels[design.ribbonColor]})` : ribbonLabel,
    ];
    if (design.card) parts.push(t.bouquet.card);
    if (design.addons.length) parts.push(design.addons.map((a) => t.bouquet.addonLabels[a]).join('، '));
    return parts.join(' • ');
  }, [design, flowerLabel, colorLabel, wrappingLabel, ribbonLabel, t]);

  // ---- Actions ----
  const handleAddToCart = async () => {
    if (!variant) return;
    setBusy(true);
    try {
      await addToCart(
        product,
        { ...variant, manage_inventory: false },
        1,
        null,
        {
          title: `${flowerLabel} — ${design.quantity} ${t.bouquet.flowers}`,
          description: summaryText,
          priceInCents: totalCents,
          priceFormatted: totalFormatted,
          currencyInfo,
          image: flower?.img,
          design,
        },
      );
      refreshInventory();
      toast({ title: t.bouquet.added, description: summaryText });
    } catch {
      toast({ title: t.product.fail, variant: 'destructive' });
    } finally {
      setBusy(false);
    }
  };

  const handleReset = () => setDesign(DEFAULT_DESIGN);

  const handleSave = async () => {
    if (!isAuthed) return;
    const name = window.prompt(t.bouquet.savePrompt, `${flowerLabel} ${design.quantity}`);
    if (!name) return;
    try {
      await pb.collection('saved_bouquets').create({
        name,
        design,
        total_cents: totalCents,
        currency: currencyInfo?.code || '',
        image_url: flower?.img || '',
        summary: summaryText,
        owner: user.id,
      });
      toast({ title: t.bouquet.saveSuccess });
      loadSaved();
    } catch {
      toast({ title: t.bouquet.saveFail, variant: 'destructive' });
    }
  };

  const handleDeleteSaved = async (id) => {
    try {
      await pb.collection('saved_bouquets').delete(id);
      loadSaved();
    } catch {
      toast({ title: t.bouquet.saveFail, variant: 'destructive' });
    }
  };

  const handleLoadSaved = (rec) => {
    setDesign({ ...DEFAULT_DESIGN, ...(rec.design || {}) });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleShare = async () => {
    const url = `${window.location.origin}/bouquet?d=${encodeURIComponent(JSON.stringify(design))}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: t.bouquet.title, text: summaryText, url });
      } else {
        await navigator.clipboard.writeText(url);
        toast({ title: t.bouquet.shared });
      }
    } catch {
      toast({ title: t.bouquet.shareFail, variant: 'destructive' });
    }
  };

  const handlePrint = () => window.print();

  return (
    <>
      <Helmet>
        <title>{t.brand} | {t.bouquet.title}</title>
        <meta name="description" content={t.bouquet.subtitle} />
      </Helmet>
      <Seo title={`${t.brand} | ${t.bouquet.title}`} description={t.bouquet.subtitle} siteName={t.brand} type="website" />

      <section className="section-rail py-12 sm:py-16">
        <Reveal>
          <p className="text-xs uppercase tracking-[0.3em] text-[hsl(var(--olive))]">{t.bouquet.title}</p>
          <h1 className="mt-3 font-display text-4xl sm:text-5xl">{t.bouquet.heading}</h1>
          <p className="mt-4 max-w-2xl text-base leading-8 text-muted-foreground">{t.bouquet.subtitle}</p>
        </Reveal>

        <div className="mt-10 grid gap-8 lg:grid-cols-[1fr_minmax(360px,420px)]">
          {/* ---------- Builder controls ---------- */}
          <div className="space-y-6 print:hidden">
            {/* Flower type */}
            <Step title={t.bouquet.stepFlower} index="1">
              <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 sm:gap-3">
                {FLOWER_TYPES.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => set({ flowerType: f.id })}
                    disabled={optionSoldOut(f.id)}
                    className={`group relative overflow-hidden rounded-2xl border transition-all active:scale-[0.98] ${optionSoldOut(f.id) ? 'cursor-not-allowed border-border opacity-50' : design.flowerType === f.id ? 'border-primary ring-2 ring-primary/30' : 'border-border hover:border-primary/40'}`}
                  >
                    <img src={f.img} alt={t.bouquet.flowerLabels[f.id]} loading="lazy" className="aspect-[3/4] w-full object-cover" />
                    <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent p-2 text-start text-[11px] font-medium leading-tight text-white sm:text-xs">
                      {t.bouquet.flowerLabels[f.id]}
                      {optionSoldOut(f.id) && (
                        <span className="mt-0.5 block text-[10px] font-normal opacity-90">{t.inventory.soldOut}</span>
                      )}
                    </span>
                  </button>
                ))}
              </div>
            </Step>

            {/* Color */}
            <Step title={t.bouquet.stepColor} index="2">
              <div className="flex flex-wrap gap-2.5">
                {COLORS.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => set({ color: c.id })}
                    aria-label={t.bouquet.colorLabels[c.id]}
                    className={`flex items-center gap-2 rounded-full border py-2 ps-2 pe-4 text-sm transition active:scale-[0.98] ${design.color === c.id ? 'border-primary ring-2 ring-primary/30' : 'border-border hover:border-primary/40'}`}
                  >
                    <span className="h-6 w-6 rounded-full ring-1 ring-black/10" style={{ background: c.hex }} />
                    {t.bouquet.colorLabels[c.id]}
                  </button>
                ))}
              </div>
            </Step>

            {/* Quantity */}
            <Step title={t.bouquet.stepQty} index="3">
              <div className="rounded-2xl border border-border bg-card p-5">
                <div className="mb-4 flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">{t.bouquet.perFlower}: {flower ? formatCurrency(flower.price, currencyInfo) : ''}</span>
                  <span className="font-display text-2xl text-primary">{design.quantity}</span>
                </div>
                <Slider
                  value={[Math.min(design.quantity, maxFlowers)]}
                  onValueChange={(v) => set({ quantity: Math.min(v[0], maxFlowers) })}
                  min={1}
                  max={Math.max(1, maxFlowers)}
                  step={1}
                  className="py-2"
                />
                {Number.isFinite(flowerAvailable) && (
                  <p className="mt-3 text-xs text-muted-foreground">
                    {t.inventory.maxAvailable.replace('{n}', maxFlowers)}
                  </p>
                )}
                <div className="mt-4 flex flex-wrap gap-2">
                  {QUANTITY_PRESETS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => set({ quantity: q })}
                      disabled={q > maxFlowers}
                      className={`min-h-[40px] rounded-full border px-4 text-sm transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40 ${design.quantity === q ? 'border-primary bg-primary text-primary-foreground' : 'border-border hover:border-primary/40'}`}
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            </Step>

            {/* Wrapping */}
            <Step title={t.bouquet.stepWrapping} index="4">
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                {WRAPPINGS.map((w) => (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => set({ wrapping: w.id })}
                    disabled={optionSoldOut(w.id)}
                    className={`rounded-2xl border p-4 text-start transition active:scale-[0.98] ${optionSoldOut(w.id) ? 'cursor-not-allowed border-border opacity-50' : design.wrapping === w.id ? 'border-primary ring-2 ring-primary/30 bg-primary/5' : 'border-border hover:border-primary/40'}`}
                  >
                    <span className="block text-sm font-medium">{t.bouquet.wrappingLabels[w.id]}</span>
                    <span className="mt-1 block text-xs text-muted-foreground">
                      {optionSoldOut(w.id) ? t.inventory.soldOut : formatCurrency(w.price, currencyInfo)}
                    </span>
                  </button>
                ))}
              </div>
            </Step>

            {/* Ribbon */}
            <Step title={t.bouquet.stepRibbon} index="5">
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {RIBBONS.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => set({ ribbon: r.id, ribbonColor: r.colors[0] || 'gold' })}
                    disabled={r.id !== 'none' && optionSoldOut(r.id)}
                    className={`rounded-2xl border p-4 text-start transition active:scale-[0.98] ${r.id !== 'none' && optionSoldOut(r.id) ? 'cursor-not-allowed border-border opacity-50' : design.ribbon === r.id ? 'border-primary ring-2 ring-primary/30 bg-primary/5' : 'border-border hover:border-primary/40'}`}
                  >
                    <span className="block text-sm font-medium">{t.bouquet.ribbonLabels[r.id]}</span>
                    <span className="mt-1 block text-xs text-muted-foreground">
                      {r.id !== 'none' && optionSoldOut(r.id)
                        ? t.inventory.soldOut
                        : r.price ? formatCurrency(r.price, currencyInfo) : '—'}
                    </span>
                  </button>
                ))}
              </div>
              {ribbon && ribbon.colors.length > 0 && (
                <div className="mt-3 flex flex-wrap items-center gap-2.5">
                  <span className="text-sm text-muted-foreground">{t.bouquet.ribbonColor}:</span>
                  {ribbon.colors.map((rc) => (
                    <button
                      key={rc}
                      type="button"
                      onClick={() => set({ ribbonColor: rc })}
                      aria-label={t.bouquet.ribbonColorLabels[rc]}
                      className={`h-8 w-8 rounded-full ring-2 transition active:scale-[0.98] ${design.ribbonColor === rc ? 'ring-primary' : 'ring-transparent hover:ring-border'}`}
                      style={{ backgroundColor: RIBBON_COLOR_HEX[rc] }}
                    />
                  ))}
                </div>
              )}
            </Step>

            {/* Card */}
            <Step title={t.bouquet.stepCard} index="6">
              <div className="rounded-2xl border border-border bg-card p-5">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">{t.bouquet.card} — {formatCurrency(2000, currencyInfo)}</span>
                  <Switch checked={design.card} onCheckedChange={(v) => set({ card: v })} />
                </div>
                {design.card && (
                  <textarea
                    value={design.cardMessage}
                    onChange={(e) => set({ cardMessage: e.target.value.slice(0, 100) })}
                    placeholder={t.bouquet.cardMessage}
                    rows={3}
                    className="mt-4 w-full rounded-xl border border-input bg-background p-3 text-sm outline-none focus:ring-2 focus:ring-ring"
                  />
                )}
                {design.card && (
                  <p className="mt-1 text-end text-xs text-muted-foreground">{design.cardMessage.length}/100</p>
                )}
              </div>
            </Step>

            {/* Add-ons */}
            <Step title={t.bouquet.stepAddons} index="7">
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {ADDONS.map((a) => {
                  const checked = design.addons.includes(a.id);
                  return (
                    <label
                      key={a.id}
                      className={`flex cursor-pointer items-center gap-3 rounded-2xl border p-4 transition active:scale-[0.99] ${checked ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/40'}`}
                    >
                      <Checkbox
                        checked={checked}
                        disabled={optionSoldOut(a.id)}
                        onCheckedChange={(v) =>
                          set({ addons: v ? [...design.addons, a.id] : design.addons.filter((x) => x !== a.id) })
                        }
                      />
                      <span className="flex-grow text-sm font-medium">{t.bouquet.addonLabels[a.id]}</span>
                      <span className="text-xs text-muted-foreground">
                        {optionSoldOut(a.id) ? t.inventory.soldOut : formatCurrency(a.price, currencyInfo)}
                      </span>
                    </label>
                  );
                })}
              </div>
            </Step>
          </div>

          {/* ---------- Live preview + actions (sticky) ---------- */}
          <div className="print:hidden">
            <div className="space-y-4 lg:sticky lg:top-24">
              <div className="overflow-hidden rounded-3xl border border-border bg-card shadow-sm">
                <div className="relative aspect-[3/4] w-full overflow-hidden">
                  <AnimatePresence mode="wait">
                    <motion.img
                      key={design.flowerType + design.color}
                      src={flower?.img}
                      alt={flowerLabel}
                      initial={{ opacity: 0, scale: 1.04 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.4, ease: 'easeOut' }}
                      className="absolute inset-0 h-full w-full object-cover"
                    />
                  </AnimatePresence>
                  {/* color tint reflecting the chosen color */}
                  <div
                    className="pointer-events-none absolute inset-0 opacity-60 mix-blend-soft-light"
                    style={{ background: color?.hex?.startsWith('linear') ? color.hex : color?.hex }}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent" />
                  <div className="absolute inset-x-0 bottom-0 p-4">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-medium text-white backdrop-blur-md">
                      <Sparkles className="h-3.5 w-3.5" /> {t.bouquet.preview}
                    </span>
                  </div>
                  {design.ribbon !== 'none' && (
                    <span
                      className="absolute end-4 top-4 h-16 w-3 rounded-full shadow-md"
                      style={{ backgroundColor: RIBBON_COLOR_HEX[design.ribbonColor] }}
                    />
                  )}
                </div>

                <div className="p-5">
                  <h2 className="font-display text-2xl">{flowerLabel} — {design.quantity} {t.bouquet.flowers}</h2>
                  <p className="mt-2 text-sm leading-6 text-muted-foreground">{summaryText}</p>

                  <div className="mt-4 flex items-end justify-between border-t border-border pt-4">
                    <span className="text-sm text-muted-foreground">{t.bouquet.total}</span>
                    <span className="font-display text-3xl text-primary">{totalFormatted}</span>
                  </div>
                </div>
              </div>

              {/* Actions */}
              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={handleAddToCart}
                  disabled={busy || !variant}
                  className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-full bg-primary text-base font-medium text-primary-foreground transition-transform active:scale-[0.99] disabled:opacity-60"
                >
                  {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                  {t.bouquet.addToCart}
                </button>

                <div className="grid grid-cols-3 gap-2.5">
                  <button type="button" onClick={handleSave} disabled={!isAuthed} className="flex min-h-[48px] items-center justify-center gap-1.5 rounded-full border border-border text-sm transition hover:bg-secondary active:scale-[0.98] disabled:opacity-50" title={isAuthed ? t.bouquet.save : t.bouquet.loginToSave}>
                    <Save className="h-4 w-4" /> <span className="hidden sm:inline">{t.bouquet.save}</span>
                  </button>
                  <button type="button" onClick={handleShare} className="flex min-h-[48px] items-center justify-center gap-1.5 rounded-full border border-border text-sm transition hover:bg-secondary active:scale-[0.98]">
                    <Share2 className="h-4 w-4" /> <span className="hidden sm:inline">{t.bouquet.share}</span>
                  </button>
                  <button type="button" onClick={handleReset} className="flex min-h-[48px] items-center justify-center gap-1.5 rounded-full border border-border text-sm transition hover:bg-secondary active:scale-[0.98]">
                    <RotateCcw className="h-4 w-4" /> <span className="hidden sm:inline">{t.bouquet.reset}</span>
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <button type="button" onClick={handlePrint} className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-full border border-border text-xs transition hover:bg-secondary active:scale-[0.98]">
                    <Printer className="h-3.5 w-3.5" /> {t.bouquet.print}
                  </button>
                  <button type="button" onClick={handlePrint} className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-full border border-border text-xs transition hover:bg-secondary active:scale-[0.98]">
                    <FileDown className="h-3.5 w-3.5" /> {t.bouquet.pdf}
                  </button>
                </div>

                {!isAuthed && (
                  <Link to="/login?redirect=/bouquet" className="mt-1 flex items-center justify-center gap-1.5 rounded-full bg-[hsl(var(--olive))] px-4 py-2.5 text-sm font-medium text-white transition hover:brightness-110">
                    <LogIn className="h-4 w-4" /> {t.bouquet.loginToSave}
                  </Link>
                )}
              </div>

              {/* Saved designs */}
              {isAuthed && (
                <div className="rounded-3xl border border-border bg-card p-5">
                  <h3 className="flex items-center gap-2 font-display text-lg"><Heart className="h-4 w-4 text-primary" /> {t.bouquet.saved}</h3>
                  {saved.length === 0 ? (
                    <p className="mt-3 text-sm text-muted-foreground">{t.bouquet.noSaved}</p>
                  ) : (
                    <ul className="mt-3 space-y-2.5">
                      {saved.map((rec) => (
                        <li key={rec.id} className="flex items-center gap-3 rounded-2xl border border-border p-2.5">
                          {rec.image_url && <img src={rec.image_url} alt={rec.name} className="h-12 w-12 rounded-lg object-cover" loading="lazy" />}
                          <div className="min-w-0 flex-grow">
                            <p className="truncate text-sm font-medium">{rec.name}</p>
                            <p className="truncate text-xs text-muted-foreground">{rec.summary}</p>
                          </div>
                          <div className="flex flex-col gap-1.5">
                            <button type="button" onClick={() => handleLoadSaved(rec)} className="rounded-full border border-border px-3 py-1 text-xs transition hover:bg-secondary">{t.bouquet.load}</button>
                            <button type="button" onClick={() => handleDeleteSaved(rec.id)} className="flex items-center justify-center gap-1 text-xs text-destructive hover:underline"><Trash2 className="h-3 w-3" /> {t.bouquet.delete}</button>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Print-only summary */}
      <div className="hidden print:block">
        <h1 style={{ fontSize: 28, margin: '0 0 8px' }}>{t.brand} — {t.bouquet.title}</h1>
        <p style={{ margin: '0 0 16px', color: '#555' }}>{summaryText}</p>
        {flower?.img && <img src={flower.img} alt="" style={{ width: 320, borderRadius: 12 }} />}
        <p style={{ marginTop: 16, fontSize: 22, fontWeight: 700 }}>{t.bouquet.total}: {totalFormatted}</p>
      </div>
    </>
  );
}

function Step({ title, index, children }) {
  return (
    <div className="rounded-3xl border border-border bg-background/60 p-5 sm:p-6">
      <h2 className="mb-4 flex items-center gap-2.5 font-display text-xl">
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">{index}</span>
        {title}
      </h2>
      {children}
    </div>
  );
}

export default BouquetBuilderPage;
