import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Helmet } from 'react-helmet';
import { useNavigate, Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft, ArrowRight, Check, CreditCard, Banknote, Loader2, Lock, MapPin,
  ShoppingBag, Tag, X, Plus, Minus, Trash2, Globe, Wallet, ShieldCheck, Bookmark,
} from 'lucide-react';
import { useCart } from '@/hooks/useCart';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { paymentApi } from '@/lib/paymentClient';
import { inventoryApi } from '@/lib/inventoryClient';
import { useInventory } from '@/hooks/useInventory';
import { formatCurrency } from '@/api/EcommerceApi';
import { useToast } from '@/hooks/use-toast';
import Reveal from '@/components/Reveal';

const STEPS = ['delivery', 'payment', 'review'];
const PHONE_RE = /^[+]?[\d\s()-]{7,20}$/;

function CheckoutPage() {
  const { t, isRtl, lang } = useLanguage();
  const { cartItems, getCartTotal, clearCart, updateQuantity, removeFromCart } = useCart();
  const { user } = useAuth();
  const { refresh: refreshInventory } = useInventory();
  const navigate = useNavigate();
  const { toast } = useToast();

  const [step, setStep] = useState(0);
  const [methods, setMethods] = useState(null);
  const [loadingMethods, setLoadingMethods] = useState(true);
  const [placing, setPlacing] = useState(false);
  const [selectedMethod, setSelectedMethod] = useState('');
  const [touched, setTouched] = useState({});

  // Coupon state
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [couponLoading, setCouponLoading] = useState(false);

  // Stock hold — the cart is reserved while the customer picks a payment
  // method, so nobody else can buy the same last bouquet mid-checkout.
  const [hold, setHold] = useState(null); // { expiresAt, ttlMinutes }
  const [holdSecondsLeft, setHoldSecondsLeft] = useState(0);
  const [stockError, setStockError] = useState(null);
  const orderPlacedRef = useRef(false);

  const [form, setForm] = useState({
    name: user?.name || '',
    phone: '',
    email: user?.email || '',
    address: '',
    city: '',
    area: '',
    date: '',
    time: '',
    notes: '',
  });

  const idempotencyRef = useRef(
    (typeof crypto !== 'undefined' && crypto.randomUUID) ? crypto.randomUUID() : `key-${Date.now()}`,
  );

  useEffect(() => {
    let active = true;
    paymentApi
      .getMethods()
      .then((m) => {
        if (!active) return;
        setMethods(m);
        const firstEnabled = ['cod', 'qi_card', 'paytabs'].find((k) => m[k]?.enabled);
        if (firstEnabled) setSelectedMethod(firstEnabled);
      })
      .catch(() => {})
      .finally(() => active && setLoadingMethods(false));
    return () => { active = false; };
  }, []);

  const currencyInfo = useMemo(() => {
    const first = cartItems[0];
    return first?.custom?.currencyInfo || first?.variant?.currency_info || { code: 'IQD', symbol: 'IQD ', decimal_digits: 0 };
  }, [cartItems]);

  const subtotalCents = useMemo(
    () => cartItems.reduce((sum, item) => {
      const price = item.custom?.priceInCents ?? item.variant.sale_price_in_cents ?? item.variant.price_in_cents;
      return sum + price * item.quantity;
    }, 0),
    [cartItems],
  );

  const codFee = (methods?.cod?.enabled && selectedMethod === 'cod') ? (methods.cod.feeCents || 0) : 0;
  const discountCents = appliedCoupon?.discount_cents || 0;
  const deliveryFee = appliedCoupon?.discount_type === 'free_delivery' ? 0 : codFee;
  const totalCents = Math.max(0, subtotalCents + deliveryFee - discountCents);

  const fmt = (cents) => formatCurrency(cents, currencyInfo);

  const enabledMethods = useMemo(() => {
    if (!methods) return [];
    return [
      { key: 'cod', label: t.payment.cod, desc: t.payment.codDescShort, icon: Banknote, accent: 'olive', enabled: methods.cod?.enabled },
      { key: 'qi_card', label: t.payment.qiCard, desc: t.payment.qiCardDesc, icon: Wallet, accent: 'gold', enabled: methods.qi_card?.enabled },
      { key: 'paytabs', label: t.payment.paytabs, desc: t.payment.paytabsDesc, icon: Globe, accent: 'red', enabled: methods.paytabs?.enabled },
    ].filter((m) => m.enabled);
  }, [methods, t]);

  const update = (k, v) => setForm((p) => ({ ...p, [k]: v }));

  const errors = useMemo(() => {
    const e = {};
    if (!form.name.trim()) e.name = t.payment.fieldRequired;
    if (!form.phone.trim()) e.phone = t.payment.fieldRequired;
    else if (!PHONE_RE.test(form.phone.trim())) e.phone = t.payment.phoneInvalid;
    if (!form.address.trim()) e.address = t.payment.fieldRequired;
    return e;
  }, [form, t]);

  const deliveryValid = Object.keys(errors).length === 0;
  const canPlace = deliveryValid && selectedMethod && cartItems.length > 0;

  const goNext = () => {
    if (step === 0) {
      setTouched({ name: true, phone: true, address: true });
      if (!deliveryValid) {
        toast({ title: t.payment.stepDelivery, description: t.payment.fieldRequired, variant: 'destructive' });
        return;
      }
    }
    if (step === 1 && !selectedMethod) {
      toast({ title: t.payment.paymentMethods, description: t.payment.selectPaymentMethod, variant: 'destructive' });
      return;
    }
    setStep((s) => Math.min(s + 1, STEPS.length - 1));
  };
  const goBack = () => setStep((s) => Math.max(s - 1, 0));

  const buildItems = () =>
    cartItems.map((item) => {
      const unitCents = item.custom?.priceInCents ?? item.variant.sale_price_in_cents ?? item.variant.price_in_cents;
      const base = {
        variant_id: item.variant?.id,
        quantity: item.quantity,
        unit_cents: unitCents,
        title: item.custom?.title || item.product.title,
        variant_title: item.custom?.description || item.variant?.title || '',
        image: item.custom?.image || item.product.media?.[0]?.url || item.product.image,
      };
      if (item.custom) {
        base.custom = {
          title: item.custom.title,
          description: item.custom.description,
          priceInCents: item.custom.priceInCents,
          image: item.custom.image,
          // The design drives which flowers, wrapping and add-ons the order
          // consumes from stock.
          design: item.custom.design || null,
        };
      }
      return base;
    });

  // Take the hold when the customer reaches the payment step, and hand it back
  // if they leave without placing the order.
  useEffect(() => {
    if (step < 1 || hold || cartItems.length === 0) return undefined;
    let active = true;
    inventoryApi
      .reserve({ items: buildItems(), reservationCode: idempotencyRef.current })
      .then((result) => {
        if (!active) return;
        setStockError(null);
        setHold({ expiresAt: result.expiresAt, ttlMinutes: result.ttlMinutes });
      })
      .catch((err) => {
        if (!active) return;
        setStockError({ message: err.message, shortages: err.data?.shortages || [] });
        refreshInventory();
      });
    return () => { active = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, cartItems.length]);

  // Release the hold if the page is left without an order being placed.
  useEffect(() => {
    const code = idempotencyRef.current;
    return () => {
      if (!orderPlacedRef.current) {
        inventoryApi.release(code).catch(() => {});
      }
    };
  }, []);

  // Countdown shown next to the payment methods.
  useEffect(() => {
    if (!hold?.expiresAt) return undefined;
    const tick = () => {
      const left = Math.max(0, Math.floor((new Date(hold.expiresAt).getTime() - Date.now()) / 1000));
      setHoldSecondsLeft(left);
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [hold]);

  const applyCoupon = async () => {
    const code = couponInput.trim();
    if (!code || couponLoading) return;
    setCouponLoading(true);
    try {
      const result = await paymentApi.validateCoupon({
        code,
        items: buildItems(),
        paymentMethod: selectedMethod || 'cod',
      });
      setAppliedCoupon(result);
      toast({ title: t.payment.couponApplied, description: result.description || result.code, variant: 'default' });
    } catch (err) {
      setAppliedCoupon(null);
      toast({ title: t.payment.couponInvalid, description: err.message, variant: 'destructive' });
    } finally {
      setCouponLoading(false);
    }
  };

  const removeCoupon = () => {
    setAppliedCoupon(null);
    setCouponInput('');
  };

  const saveForLater = () => {
    try {
      localStorage.setItem('e-commerce-cart-saved', JSON.stringify(cartItems));
      toast({ title: t.payment.saveForLater, description: t.payment.savedForLater, variant: 'default' });
    } catch {
      toast({ title: t.payment.saveForLater, variant: 'destructive' });
    }
  };

  const placeOrder = async () => {
    if (!canPlace || placing) return;
    setPlacing(true);
    try {
      const result = await paymentApi.checkout({
        items: buildItems(),
        customer: { name: form.name, phone: form.phone, email: form.email },
        delivery: {
          address: form.address,
          city: form.city,
          area: form.area,
          date: form.date,
          time: form.time,
          notes: form.notes,
        },
        paymentMethod: selectedMethod,
        couponCode: appliedCoupon?.code || undefined,
        idempotencyKey: idempotencyRef.current,
      });

      orderPlacedRef.current = true;
      refreshInventory();
      if (result.redirectUrl) {
        window.location.href = result.redirectUrl;
        return;
      }
      clearCart();
      navigate(`/payment/success?order=${result.order.id}`);
    } catch (err) {
      setPlacing(false);
      if (err.data?.outOfStock) {
        setStockError({ message: err.message, shortages: err.data.shortages || [] });
        refreshInventory();
        toast({ title: t.inventory.notEnough, description: t.inventory.notEnoughDesc, variant: 'destructive' });
        return;
      }
      const orderId = err.data?.order?.id;
      if (orderId) {
        navigate(`/payment/failed?order=${orderId}`);
        return;
      }
      toast({ title: t.payment.paymentFailed, description: err.message, variant: 'destructive' });
    }
  };

  if (cartItems.length === 0) {
    return (
      <div className="section-rail flex min-h-[60dvh] flex-col items-center justify-center text-center">
        <Helmet><title>{t.payment.checkout} | {t.brand}</title></Helmet>
        <ShoppingBag className="mb-4 h-12 w-12 text-muted-foreground" strokeWidth={1.2} />
        <p className="font-display text-2xl">{t.payment.emptyCart}</p>
        <p className="mt-2 text-muted-foreground">{t.payment.emptyCartHint}</p>
        <Link to="/store" className="btn-primary mt-8">{t.payment.continueShopping}</Link>
      </div>
    );
  }

  return (
    <div className="section-rail py-10 sm:py-16">
      <Helmet>
        <title>{t.payment.checkout} | {t.brand}</title>
        <meta name="description" content={t.payment.checkout} />
        <html lang={lang} />
      </Helmet>

      <Reveal>
        <h1 className="font-display text-4xl sm:text-5xl">{t.payment.checkout}</h1>
        <p className="mt-2 flex items-center gap-2 text-sm text-muted-foreground">
          <Lock className="h-4 w-4" /> {t.brandEn} · {t.payment.securePayment}
        </p>
      </Reveal>

      {/* Stepper */}
      <div className="mt-8 flex items-center gap-2 sm:gap-4">
        {STEPS.map((s, i) => (
          <React.Fragment key={s}>
            <div className="flex items-center gap-2">
              <span className={`flex h-8 w-8 items-center justify-center rounded-full text-sm font-medium transition ${i <= step ? 'bg-primary text-primary-foreground' : 'bg-secondary text-muted-foreground'}`}>
                {i < step ? <Check className="h-4 w-4" /> : i + 1}
              </span>
              <span className={`hidden text-sm sm:inline ${i <= step ? 'text-foreground' : 'text-muted-foreground'}`}>
                {t.payment[`step${s.charAt(0).toUpperCase() + s.slice(1)}`]}
              </span>
            </div>
            {i < STEPS.length - 1 && <div className={`h-px flex-1 ${i < step ? 'bg-primary' : 'bg-border'}`} />}
          </React.Fragment>
        ))}
      </div>

      <div className="mt-10 grid gap-8 lg:grid-cols-[1fr_400px]">
        {/* Main step area */}
        <div className="rounded-3xl border border-border bg-card p-6 shadow-sm sm:p-8">
          <AnimatePresence mode="wait">
            {step === 0 && (
              <motion.div key="delivery" initial={{ opacity: 0, x: isRtl ? -20 : 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: isRtl ? 20 : -20 }}>
                <div className="mb-6 flex items-center gap-2">
                  <MapPin className="h-5 w-5 text-primary" />
                  <h2 className="font-display text-2xl">{t.payment.stepDelivery}</h2>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label={t.payment.fullName} required error={touched.name && errors.name}>
                    <input className="sf-input" value={form.name} onChange={(e) => update('name', e.target.value)} onBlur={() => setTouched((p) => ({ ...p, name: true }))} />
                  </Field>
                  <Field label={t.payment.phone} required error={touched.phone && errors.phone}>
                    <input className="sf-input" type="tel" dir="ltr" value={form.phone} onChange={(e) => update('phone', e.target.value)} onBlur={() => setTouched((p) => ({ ...p, phone: true }))} />
                  </Field>
                  <Field label={t.payment.email}>
                    <input className="sf-input" type="email" dir="ltr" value={form.email} onChange={(e) => update('email', e.target.value)} />
                  </Field>
                  <Field label={t.payment.city}>
                    <input className="sf-input" value={form.city} onChange={(e) => update('city', e.target.value)} />
                  </Field>
                  <Field label={t.payment.area}>
                    <select className="sf-input" value={form.area} onChange={(e) => update('area', e.target.value)}>
                      <option value="">{t.payment.area}</option>
                      {(methods?.cod?.allowedAreas || []).map((a) => (
                        <option key={a} value={a}>{a}</option>
                      ))}
                    </select>
                  </Field>
                  <Field label={t.payment.deliveryDate}>
                    <input className="sf-input" type="date" value={form.date} onChange={(e) => update('date', e.target.value)} />
                  </Field>
                  <Field label={t.payment.deliveryTime}>
                    <input className="sf-input" type="time" value={form.time} onChange={(e) => update('time', e.target.value)} />
                  </Field>
                  <div className="sm:col-span-2">
                    <Field label={t.payment.address} required error={touched.address && errors.address}>
                      <input className="sf-input" value={form.address} onChange={(e) => update('address', e.target.value)} onBlur={() => setTouched((p) => ({ ...p, address: true }))} />
                    </Field>
                  </div>
                  <div className="sm:col-span-2">
                    <Field label={t.payment.notes}>
                      <textarea className="sf-input min-h-[80px] resize-y" value={form.notes} onChange={(e) => update('notes', e.target.value)} />
                    </Field>
                  </div>
                </div>
              </motion.div>
            )}

            {step === 1 && (
              <motion.div key="payment" initial={{ opacity: 0, x: isRtl ? -20 : 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: isRtl ? 20 : -20 }}>
                <div className="mb-6 flex items-center gap-2">
                  <CreditCard className="h-5 w-5 text-primary" />
                  <h2 className="font-display text-2xl">{t.payment.stepPayment}</h2>
                </div>
                <p className="mb-5 text-sm text-muted-foreground">{t.payment.selectPayment}</p>

                {stockError && (
                  <div className="mb-5 rounded-2xl border border-destructive/40 bg-destructive/5 p-4">
                    <p className="text-sm font-medium text-destructive">{t.inventory.notEnough}</p>
                    <p className="mt-1 text-xs text-muted-foreground">{t.inventory.notEnoughDesc}</p>
                    {stockError.shortages?.length > 0 && (
                      <ul className="mt-2 space-y-1 text-xs text-muted-foreground">
                        {stockError.shortages.map((sh) => (
                          <li key={sh.sku}>
                            {sh.name} — {sh.available > 0 ? t.inventory.onlyLeft.replace('{n}', sh.available) : t.inventory.soldOut}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}

                {hold && holdSecondsLeft > 0 && (
                  <div className="mb-5 flex items-center gap-2 rounded-2xl border border-primary/25 bg-primary/5 px-4 py-3 text-xs text-primary">
                    <Lock className="h-3.5 w-3.5" strokeWidth={1.9} />
                    <span>
                      {t.inventory.stockHeld.replace('{n}', Math.ceil(holdSecondsLeft / 60))}
                      {' · '}
                      {String(Math.floor(holdSecondsLeft / 60)).padStart(2, '0')}:
                      {String(holdSecondsLeft % 60).padStart(2, '0')}
                    </span>
                  </div>
                )}

                {loadingMethods ? (
                  <div className="flex items-center gap-2 text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> {t.payment.processing}</div>
                ) : enabledMethods.length === 0 ? (
                  <p className="text-muted-foreground">{t.payment.paymentFailed}</p>
                ) : (
                  <div className="grid gap-3 sm:grid-cols-1">
                    {enabledMethods.map((m) => (
                      <PaymentCard
                        key={m.key}
                        method={m}
                        active={selectedMethod === m.key}
                        onSelect={() => setSelectedMethod(m.key)}
                      />
                    ))}
                  </div>
                )}
                <div className="mt-6 flex items-center gap-2 rounded-2xl border border-border bg-secondary/40 px-4 py-3 text-xs text-muted-foreground">
                  <ShieldCheck className="h-4 w-4 shrink-0 text-[hsl(var(--olive))]" />
                  <span>{t.payment.securePayment} · {t.brandEn}</span>
                </div>
              </motion.div>
            )}

            {step === 2 && (
              <motion.div key="review" initial={{ opacity: 0, x: isRtl ? -20 : 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: isRtl ? 20 : -20 }}>
                <h2 className="mb-6 font-display text-2xl">{t.payment.stepReview}</h2>
                <div className="space-y-4">
                  <ReviewBlock title={t.payment.stepDelivery}>
                    <p>{form.name} · {form.phone}</p>
                    <p className="text-muted-foreground">{form.address}{form.city ? `, ${form.city}` : ''}{form.area ? ` — ${form.area}` : ''}</p>
                    {form.date && <p className="text-muted-foreground">{t.payment.deliveryDateLabel}: {form.date}{form.time ? ` ${form.time}` : ''}</p>}
                  </ReviewBlock>
                  <ReviewBlock title={t.payment.stepPayment}>
                    <p>{enabledMethods.find((m) => m.key === selectedMethod)?.label || selectedMethod}</p>
                  </ReviewBlock>
                  <ReviewBlock title={t.payment.items}>
                    {cartItems.map((item) => (
                      <div key={item.lineId} className="flex items-center gap-3 py-1">
                        <img src={item.custom?.image || item.product.media?.[0]?.url || item.product.image} alt="" className="h-10 w-10 rounded-lg object-cover" />
                        <span className="flex-grow truncate text-sm">{item.custom?.title || item.product.title} × {item.quantity}</span>
                        <span className="text-sm font-medium">{fmt((item.custom?.priceInCents ?? item.variant.sale_price_in_cents ?? item.variant.price_in_cents) * item.quantity)}</span>
                      </div>
                    ))}
                  </ReviewBlock>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Nav buttons */}
          <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
            {step > 0 ? (
              <button type="button" onClick={goBack} className="btn-outline">
                {isRtl ? <ArrowRight className="h-4 w-4" /> : <ArrowLeft className="h-4 w-4" />}
                {t.payment.back}
              </button>
            ) : (
              <Link to="/store" className="btn-outline">{t.payment.continueShopping}</Link>
            )}

            <div className="flex flex-wrap items-center gap-3">
              {step === 0 && (
                <button type="button" onClick={saveForLater} className="btn-outline">
                  <Bookmark className="h-4 w-4" /> {t.payment.saveForLater}
                </button>
              )}
              {step < STEPS.length - 1 ? (
                <button type="button" onClick={goNext} className="btn-primary">
                  {t.payment.next}
                  {isRtl ? <ArrowLeft className="h-4 w-4" /> : <ArrowRight className="h-4 w-4" />}
                </button>
              ) : (
                <button type="button" onClick={placeOrder} disabled={placing || !canPlace} className="btn-primary disabled:opacity-60">
                  {placing && <Loader2 className="h-4 w-4 animate-spin" />}
                  {placing ? t.payment.processing : t.payment.placeOrder}
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Order summary — sticky on desktop */}
        <aside className="h-fit rounded-3xl border border-border bg-secondary/40 p-6 shadow-sm lg:sticky lg:top-24">
          <h2 className="font-display text-xl">{t.payment.orderSummary}</h2>

          {/* Editable items */}
          <div className="mt-4 space-y-4">
            {cartItems.map((item) => {
              const unit = item.custom?.priceInCents ?? item.variant.sale_price_in_cents ?? item.variant.price_in_cents;
              return (
                <div key={item.lineId} className="flex items-start gap-3">
                  <img src={item.custom?.image || item.product.media?.[0]?.url || item.product.image} alt="" className="h-14 w-14 shrink-0 rounded-xl object-cover ring-1 ring-border" />
                  <div className="min-w-0 flex-grow">
                    <p className="truncate text-sm font-medium">{item.custom?.title || item.product.title}</p>
                    <p className="text-xs text-muted-foreground">{fmt(unit)} / {t.payment.qty}</p>
                    <div className="mt-2 flex items-center gap-2">
                      <QtyStepper
                        value={item.quantity}
                        onDec={() => updateQuantity(item.lineId, Math.max(1, item.quantity - 1))}
                        onInc={() => updateQuantity(item.lineId, item.quantity + 1)}
                      />
                      <button
                        type="button"
                        onClick={() => removeFromCart(item.lineId)}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-destructive/10 hover:text-destructive"
                        aria-label={t.cart.remove}
                      >
                        <Trash2 className="h-4 w-4" strokeWidth={1.7} />
                      </button>
                    </div>
                  </div>
                  <span className="text-sm font-semibold">{fmt(unit * item.quantity)}</span>
                </div>
              );
            })}
          </div>

          {/* Coupon */}
          <div className="mt-5 border-t border-border pt-5">
            {appliedCoupon ? (
              <div className="flex items-center justify-between rounded-xl border border-[hsl(var(--olive))]/40 bg-[hsl(var(--olive))]/10 px-3 py-2.5 text-sm">
                <span className="flex items-center gap-2 text-foreground">
                  <Tag className="h-4 w-4 text-[hsl(var(--olive))]" />
                  <span className="font-medium">{appliedCoupon.code}</span>
                  <span className="text-muted-foreground">· −{fmt(appliedCoupon.discount_cents)}</span>
                </span>
                <button type="button" onClick={removeCoupon} className="flex h-7 w-7 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-secondary hover:text-foreground" aria-label={t.payment.removeCoupon}>
                  <X className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <div className="flex gap-2">
                <div className="relative flex-grow">
                  <Tag className="pointer-events-none absolute inset-y-0 start-3 my-auto h-4 w-4 text-muted-foreground" />
                  <input
                    className="sf-input ps-9"
                    placeholder={t.payment.couponPlaceholder}
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); applyCoupon(); } }}
                  />
                </div>
                <button type="button" onClick={applyCoupon} disabled={couponLoading || !couponInput.trim()} className="btn-olive shrink-0 px-5 disabled:opacity-60">
                  {couponLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : t.payment.applyCoupon}
                </button>
              </div>
            )}
          </div>

          {/* Totals */}
          <div className="mt-5 space-y-2 border-t border-border pt-5 text-sm">
            <Row label={t.payment.subtotal} value={fmt(subtotalCents)} />
            {deliveryFee > 0 && <Row label={t.payment.delivery} value={fmt(deliveryFee)} />}
            {discountCents > 0 && <Row label={t.payment.discount} value={`−${fmt(discountCents)}`} accent />}
            <Row label={t.payment.tax} value={fmt(0)} muted />
            <div className="mt-2 flex items-center justify-between border-t border-border pt-3">
              <span className="font-display text-lg">{t.payment.total}</span>
              <span className="font-display text-xl text-primary">{fmt(totalCents)}</span>
            </div>
          </div>

          <p className="mt-4 flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
            <Lock className="h-3.5 w-3.5" /> {t.payment.securePayment}
          </p>
        </aside>
      </div>
    </div>
  );
}

function PaymentCard({ method, active, onSelect }) {
  const Icon = method.icon;
  const accentColor =
    method.accent === 'gold' ? 'text-[hsl(var(--gold))]' :
    method.accent === 'red' ? 'text-primary' :
    'text-[hsl(var(--olive))]';
  return (
    <button
      type="button"
      onClick={onSelect}
      className={`group relative flex items-center gap-4 overflow-hidden rounded-2xl border-2 p-4 text-start transition-all duration-200 ${active ? 'border-primary bg-primary/5 shadow-md' : 'border-border bg-card hover:border-primary/40 hover:shadow-sm'}`}
    >
      <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl transition ${active ? 'bg-primary text-primary-foreground' : 'bg-secondary'}`}>
        <Icon className={`h-6 w-6 ${active ? 'text-primary-foreground' : accentColor}`} strokeWidth={1.6} />
      </span>
      <span className="flex-grow">
        <span className="block font-medium tracking-wide">{method.label}</span>
        <span className="block text-xs text-muted-foreground">{method.desc}</span>
      </span>
      <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 transition ${active ? 'border-primary bg-primary' : 'border-border group-hover:border-primary/40'}`}>
        {active && <Check className="h-3 w-3 text-primary-foreground" strokeWidth={3} />}
      </span>
    </button>
  );
}

function QtyStepper({ value, onDec, onInc }) {
  return (
    <div className="inline-flex items-center rounded-lg border border-border bg-background">
      <button type="button" onClick={onDec} className="flex h-8 w-8 items-center justify-center text-muted-foreground transition hover:text-foreground active:scale-95" aria-label="−">
        <Minus className="h-3.5 w-3.5" strokeWidth={2} />
      </button>
      <span className="min-w-[2rem] text-center text-sm font-medium">{value}</span>
      <button type="button" onClick={onInc} className="flex h-8 w-8 items-center justify-center text-muted-foreground transition hover:text-foreground active:scale-95" aria-label="+">
        <Plus className="h-3.5 w-3.5" strokeWidth={2} />
      </button>
    </div>
  );
}

function Field({ label, required, error, children }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm text-muted-foreground">
        {label}{required && <span className="text-primary"> *</span>}
      </span>
      {children}
      {error && <span className="mt-1 block text-xs text-destructive">{error}</span>}
    </label>
  );
}

function ReviewBlock({ title, children }) {
  return (
    <div className="rounded-2xl border border-border bg-background/60 p-4">
      <p className="mb-2 text-xs uppercase tracking-[0.2em] text-muted-foreground">{title}</p>
      <div className="text-sm">{children}</div>
    </div>
  );
}

function Row({ label, value, muted, accent }) {
  return (
    <div className="flex items-center justify-between">
      <span className={muted ? 'text-muted-foreground' : 'text-foreground'}>{label}</span>
      <span className={accent ? 'font-medium text-[hsl(var(--olive))]' : muted ? 'text-muted-foreground' : 'text-foreground'}>{value}</span>
    </div>
  );
}

export default CheckoutPage;
