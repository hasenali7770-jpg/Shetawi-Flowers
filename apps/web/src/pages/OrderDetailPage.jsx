import React, { useEffect, useState } from 'react';
import { Helmet } from 'react-helmet';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowLeft, ArrowRight, MapPin, CreditCard, Clock, Package, Loader2,
  XCircle, RefreshCw, History, Truck, CheckCircle2,
} from 'lucide-react';
import { orderApi, paymentApi } from '@/lib/paymentClient';
import { useLanguage } from '@/contexts/LanguageContext';
import { formatCurrency } from '@/api/EcommerceApi';
import { useToast } from '@/hooks/use-toast';
import Reveal from '@/components/Reveal';
import { StatusBadge, PaymentStatusBadge } from '@/components/OrderStatusBadges';

const STATUS_FLOW = ['new', 'confirmed', 'preparing', 'designing_bouquet', 'ready', 'out_for_delivery', 'delivered'];

function OrderDetailPage() {
  const { id } = useParams();
  const { t, isRtl, lang } = useLanguage();
  const navigate = useNavigate();
  const { toast } = useToast();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [cancelling, setCancelling] = useState(false);
  const [retrying, setRetrying] = useState(false);

  const load = () => {
    setLoading(true);
    orderApi.getOrder(id)
      .then(setData)
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  };

  useEffect(load, [id]);

  const Arrow = isRtl ? ArrowRight : ArrowLeft;
  const currencyInfo = { code: 'IQD', symbol: 'IQD ', decimal_digits: 0 };
  const fmt = (cents) => formatCurrency(cents || 0, currencyInfo);

  const handleCancel = async () => {
    if (!window.confirm(t.orders.cancelConfirm)) return;
    setCancelling(true);
    try {
      await orderApi.cancelOrder(id, t.orders.cancelReason);
      toast({ title: t.orders.cancelSuccess });
      load();
    } catch (err) {
      toast({ title: t.orders.cancelFailed, description: err.message, variant: 'destructive' });
    } finally {
      setCancelling(false);
    }
  };

  const handleRetry = async () => {
    if (!data?.transaction) return;
    setRetrying(true);
    try {
      const result = await paymentApi.retry({
        orderId: id,
        paymentMethod: data.order.payment_method,
        idempotencyKey: `retry-${Date.now()}`,
      });
      if (result.redirectUrl) {
        window.location.href = result.redirectUrl;
        return;
      }
      navigate(`/payment/success?order=${id}`);
    } catch (err) {
      toast({ title: t.payment.paymentFailed, description: err.message, variant: 'destructive' });
    } finally {
      setRetrying(false);
    }
  };

  if (loading) {
    return (
      <div className="section-rail flex min-h-[50dvh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="section-rail py-20 text-center">
        <Helmet><title>{t.orders.tracking} | {t.brand}</title></Helmet>
        <p className="font-display text-2xl">{t.orders.noOrders}</p>
        <Link to="/orders" className="btn-primary mt-6">{t.orders.backToOrders}</Link>
      </div>
    );
  }

  const { order, items, history, transaction } = data;
  const currentStep = STATUS_FLOW.indexOf(order.order_status);
  const canCancel = !['paid', 'refunded', 'partially_refunded'].includes(order.payment_status) && order.order_status !== 'delivered' && order.order_status !== 'cancelled';
  const canRetry = order.payment_status === 'failed' || order.payment_status === 'expired';

  return (
    <div className="section-rail py-10 sm:py-16">
      <Helmet>
        <title>{t.orders.tracking} · {order.order_number} | {t.brand}</title>
        <meta name="description" content={t.orders.tracking} />
        <html lang={lang} />
      </Helmet>

      <Reveal>
        <Link to="/orders" className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <Arrow className="h-4 w-4" /> {t.orders.backToOrders}
        </Link>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-3xl sm:text-4xl">{order.order_number}</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {new Date(order.created).toLocaleString(lang === 'ar' ? 'ar-IQ' : lang === 'ku' ? 'ku-IQ' : 'en-GB')}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={order.order_status} />
            <PaymentStatusBadge status={order.payment_status} />
          </div>
        </div>
      </Reveal>

      {/* Progress tracker */}
      {order.order_status !== 'cancelled' && (
        <div className="mt-8 overflow-x-auto">
          <div className="flex min-w-[640px] items-center gap-1">
            {STATUS_FLOW.map((s, i) => {
              const done = i <= currentStep;
              const isCurrent = i === currentStep;
              return (
                <React.Fragment key={s}>
                  <div className="flex flex-col items-center gap-2">
                    <span className={`flex h-9 w-9 items-center justify-center rounded-full text-sm transition ${done ? 'bg-primary text-primary-foreground' : 'bg-secondary text-muted-foreground'} ${isCurrent ? 'ring-4 ring-primary/20' : ''}`}>
                      {i < currentStep ? <CheckCircle2 className="h-5 w-5" /> : i + 1}
                    </span>
                    <span className={`whitespace-nowrap text-xs ${done ? 'text-foreground' : 'text-muted-foreground'}`}>{t.orders.status[s]}</span>
                  </div>
                  {i < STATUS_FLOW.length - 1 && <div className={`h-1 flex-1 rounded ${i < currentStep ? 'bg-primary' : 'bg-border'}`} />}
                </React.Fragment>
              );
            })}
          </div>
        </div>
      )}

      <div className="mt-10 grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          {/* Items */}
          <section className="rounded-3xl border border-border bg-card p-6 shadow-sm">
            <h2 className="mb-4 flex items-center gap-2 font-display text-xl"><Package className="h-5 w-5 text-primary" /> {t.orders.items}</h2>
            <div className="space-y-3">
              {(items && items.length ? items : (order.items || []).map((it, i) => ({ product_name: it.title, quantity: it.quantity, unit_price_cents: it.unit_cents, total_price_cents: it.total_cents, image_url: it.image }))).map((item, i) => (
                <div key={item.id || i} className="flex items-center gap-3 border-b border-border pb-3 last:border-0 last:pb-0">
                  {item.image_url && <img src={item.image_url} alt="" className="h-12 w-12 rounded-lg object-cover" />}
                  <div className="min-w-0 flex-grow">
                    <p className="truncate text-sm font-medium">{item.product_name}</p>
                    <p className="text-xs text-muted-foreground">{item.quantity} × {fmt(item.unit_price_cents)}</p>
                  </div>
                  <span className="text-sm font-semibold">{fmt(item.total_price_cents)}</span>
                </div>
              ))}
            </div>
          </section>

          {/* Status history */}
          <section className="rounded-3xl border border-border bg-card p-6 shadow-sm">
            <h2 className="mb-4 flex items-center gap-2 font-display text-xl"><History className="h-5 w-5 text-primary" /> {t.orders.statusHistory}</h2>
            <div className="relative space-y-4 ps-4">
              <div className="absolute inset-y-2 start-0 w-px bg-border" />
              {(history || []).map((h, i) => (
                <div key={h.id || i} className="relative">
                  <span className="absolute -start-4 top-1.5 h-2.5 w-2.5 rounded-full bg-primary ring-4 ring-background" />
                  <div className="rounded-xl bg-secondary/40 px-4 py-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-medium">
                        {h.field === 'payment_status' ? <PaymentStatusBadge status={h.new_status} /> : <StatusBadge status={h.new_status} />}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {new Date(h.created).toLocaleString(lang === 'ar' ? 'ar-IQ' : lang === 'ku' ? 'ku-IQ' : 'en-GB')}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {t.orders.changedBy}: {h.changed_by_label || 'system'}
                      {h.old_status ? ` · ${h.field === 'payment_status' ? (t.orders.paymentStatus[h.old_status] || h.old_status) : (t.orders.status[h.old_status] || h.old_status)} → ${h.field === 'payment_status' ? (t.orders.paymentStatus[h.new_status] || h.new_status) : (t.orders.status[h.new_status] || h.new_status)}` : ''}
                    </p>
                  </div>
                </div>
              ))}
              {(!history || history.length === 0) && <p className="text-sm text-muted-foreground">—</p>}
            </div>
          </section>
        </div>

        {/* Sidebar */}
        <aside className="space-y-6">
          <section className="rounded-3xl border border-border bg-secondary/40 p-6 shadow-sm">
            <h2 className="mb-4 flex items-center gap-2 font-display text-xl"><MapPin className="h-5 w-5 text-primary" /> {t.orders.deliveryInfo}</h2>
            <div className="space-y-2 text-sm">
              <p className="font-medium">{order.customer_name}</p>
              <p className="text-muted-foreground" dir="ltr">{order.customer_phone}</p>
              <p className="text-muted-foreground">{order.delivery_address}</p>
              {(order.delivery_city || order.delivery_area) && <p className="text-muted-foreground">{order.delivery_area}{order.delivery_city ? `, ${order.delivery_city}` : ''}</p>}
              {order.delivery_date && <p className="text-muted-foreground">{t.payment.deliveryDateLabel}: {order.delivery_date}{order.delivery_time ? ` ${order.delivery_time}` : ''}</p>}
              {order.estimated_delivery_time && (
                <p className="mt-2 flex items-center gap-1.5 text-xs text-[hsl(var(--olive))]"><Clock className="h-3.5 w-3.5" /> {t.orders.estimatedDelivery}: {order.estimated_delivery_time}</p>
              )}
              {order.delivery_notes && <p className="mt-2 rounded-lg bg-background/60 p-2 text-xs text-muted-foreground">{order.delivery_notes}</p>}
            </div>
          </section>

          <section className="rounded-3xl border border-border bg-card p-6 shadow-sm">
            <h2 className="mb-4 flex items-center gap-2 font-display text-xl"><CreditCard className="h-5 w-5 text-primary" /> {t.orders.paymentInfo}</h2>
            <div className="space-y-2 text-sm">
              <Row label={t.payment.subtotal} value={fmt(order.subtotal_cents)} />
              {order.delivery_fee_cents > 0 && <Row label={t.payment.delivery} value={fmt(order.delivery_fee_cents)} />}
              {order.discount_cents > 0 && <Row label={t.payment.discount} value={`−${fmt(order.discount_cents)}`} accent />}
              <Row label={t.payment.tax} value={fmt(order.tax_cents)} muted />
              <div className="mt-2 flex items-center justify-between border-t border-border pt-3">
                <span className="font-display text-lg">{t.payment.total}</span>
                <span className="font-display text-xl text-primary">{fmt(order.total_cents)}</span>
              </div>
              {order.coupon_code && <p className="mt-2 text-xs text-[hsl(var(--olive))]">{t.payment.coupon}: {order.coupon_code}</p>}
              {transaction?.transaction_id && <p className="text-xs text-muted-foreground" dir="ltr">TXN: {transaction.transaction_id}</p>}
            </div>
          </section>

          {order.notes_from_admin && (
            <section className="rounded-3xl border border-border bg-card p-6 shadow-sm">
              <h2 className="mb-2 font-display text-xl">{t.orders.adminNotes}</h2>
              <p className="text-sm text-muted-foreground">{order.notes_from_admin}</p>
            </section>
          )}

          <div className="flex flex-col gap-3">
            {canRetry && (
              <button onClick={handleRetry} disabled={retrying} className="btn-primary disabled:opacity-60">
                {retrying ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
                {t.orders.retryPayment}
              </button>
            )}
            {canCancel && (
              <button onClick={handleCancel} disabled={cancelling} className="btn-outline border-destructive/40 text-destructive hover:bg-destructive/10 disabled:opacity-60">
                {cancelling ? <Loader2 className="h-4 w-4 animate-spin" /> : <XCircle className="h-4 w-4" />}
                {t.orders.cancelOrder}
              </button>
            )}
          </div>
        </aside>
      </div>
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

export default OrderDetailPage;
