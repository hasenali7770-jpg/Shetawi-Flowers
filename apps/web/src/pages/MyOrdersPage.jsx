import React, { useEffect, useState } from 'react';
import { Helmet } from 'react-helmet';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Package, ChevronLeft, ChevronRight, Loader2, ShoppingBag } from 'lucide-react';
import { orderApi } from '@/lib/paymentClient';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { formatCurrency } from '@/api/EcommerceApi';
import Reveal from '@/components/Reveal';
import { StatusBadge, PaymentStatusBadge } from '@/components/OrderStatusBadges';

function MyOrdersPage() {
  const { t, isRtl, lang } = useLanguage();
  const { user } = useAuth();
  const [orders, setOrders] = useState(null);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    orderApi
      .myOrders(filter ? { status: filter } : null)
      .then((data) => active && setOrders(data.orders))
      .catch(() => active && setOrders([]))
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, [filter]);

  const Arrow = isRtl ? ChevronLeft : ChevronRight;
  const currencyInfo = { code: 'IQD', symbol: 'IQD ', decimal_digits: 0 };

  return (
    <div className="section-rail py-10 sm:py-16">
      <Helmet>
        <title>{t.orders.title} | {t.brand}</title>
        <meta name="description" content={t.orders.title} />
        <html lang={lang} />
      </Helmet>

      <Reveal>
        <h1 className="font-display text-4xl sm:text-5xl">{t.orders.title}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{user?.email}</p>
      </Reveal>

      <div className="mt-6 flex flex-wrap gap-2">
        {['', 'new', 'confirmed', 'preparing', 'out_for_delivery', 'delivered', 'cancelled'].map((s) => (
          <button
            key={s || 'all'}
            onClick={() => setFilter(s)}
            className={`rounded-full px-4 py-2 text-sm transition ${filter === s ? 'bg-primary text-primary-foreground' : 'bg-secondary text-muted-foreground hover:bg-secondary/70'}`}
          >
            {s ? t.orders.status[s] : t.admin.all}
          </button>
        ))}
      </div>

      <div className="mt-8 space-y-4">
        {loading ? (
          <div className="flex items-center gap-2 text-muted-foreground"><Loader2 className="h-5 w-5 animate-spin" /> {t.store.loading}…</div>
        ) : !orders || orders.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-3xl border border-border bg-card py-20 text-center">
            <ShoppingBag className="mb-4 h-12 w-12 text-muted-foreground" strokeWidth={1.2} />
            <p className="font-display text-2xl">{t.orders.noOrders}</p>
            <Link to="/store" className="btn-primary mt-6">{t.payment.continueShopping}</Link>
          </div>
        ) : (
          orders.map((order, i) => (
            <motion.div
              key={order.id}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.05 }}
              className="rounded-2xl border border-border bg-card p-5 shadow-sm transition hover:shadow-md"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-secondary">
                    <Package className="h-5 w-5 text-[hsl(var(--olive))]" strokeWidth={1.6} />
                  </span>
                  <div>
                    <p className="font-medium">{order.order_number}</p>
                    <p className="text-xs text-muted-foreground">
                      {new Date(order.created).toLocaleDateString(lang === 'ar' ? 'ar-IQ' : lang === 'ku' ? 'ku-IQ' : 'en-GB')}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <StatusBadge status={order.order_status} />
                  <PaymentStatusBadge status={order.payment_status} />
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
                <div className="text-sm text-muted-foreground">
                  {(order.items || []).length} {t.orders.items} · {order.delivery_area || order.delivery_city || '—'}
                </div>
                <div className="flex items-center gap-4">
                  <span className="font-display text-lg text-primary">{formatCurrency(order.total_cents, currencyInfo)}</span>
                  <Link to={`/orders/${order.id}`} className="btn-outline px-5 py-2 text-sm">
                    {t.orders.viewOrder}
                    <Arrow className="h-4 w-4" />
                  </Link>
                </div>
              </div>
            </motion.div>
          ))
        )}
      </div>
    </div>
  );
}

export default MyOrdersPage;
