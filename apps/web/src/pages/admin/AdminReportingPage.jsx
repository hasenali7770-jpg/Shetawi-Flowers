import React, { useEffect, useState } from 'react';
import { Helmet } from 'react-helmet';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Loader2, TrendingUp, ShoppingBag, DollarSign, Percent, MapPin, Award, ArrowLeft } from 'lucide-react';
import { orderApi } from '@/lib/paymentClient';
import { useLanguage } from '@/contexts/LanguageContext';
import { formatCurrency } from '@/api/EcommerceApi';
import { formatNumber } from '@/lib/format';
import Reveal from '@/components/Reveal';
import CountUp from '@/components/CountUp';

function AdminReportingPage() {
  const { t, lang, isRtl } = useLanguage();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    orderApi.adminReporting()
      .then((d) => active && setStats(d))
      .catch(() => active && setStats(null))
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, []);

  const currencyInfo = { code: 'IQD', symbol: 'IQD ', decimal_digits: 0 };
  const fmt = (c) => formatCurrency(c || 0, currencyInfo);

  if (loading) {
    return (
      <div className="section-rail flex min-h-[50dvh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!stats) {
    return (
      <div className="section-rail py-20 text-center">
        <Helmet><title>{t.admin.reporting} | {t.brand}</title></Helmet>
        <p className="font-display text-2xl">{t.admin.noOrders}</p>
        <Link to="/admin/payments" className="btn-primary mt-6">{t.admin.ordersManagement}</Link>
      </div>
    );
  }

  const cards = [
    { label: t.admin.dailyOrders, value: stats.dailyOrders, icon: ShoppingBag, color: 'text-blue-600', count: true },
    { label: t.admin.totalRevenue, value: stats.totalRevenue, icon: DollarSign, color: 'text-green-600', money: true },
    { label: t.admin.todayRevenue, value: stats.todayRevenue, icon: TrendingUp, color: 'text-teal-600', money: true },
    { label: t.admin.monthRevenue, value: stats.monthRevenue, icon: TrendingUp, color: 'text-indigo-600', money: true },
    { label: t.admin.avgOrder, value: stats.averageOrderValue, icon: DollarSign, color: 'text-amber-600', money: true },
    { label: t.admin.paymentSuccessRate, value: stats.paymentSuccessRate, icon: Percent, color: 'text-purple-600', suffix: '%' },
  ];

  return (
    <div className="section-rail py-10 sm:py-16">
      <Helmet>
        <title>{t.admin.reporting} | {t.brand}</title>
        <meta name="description" content={t.admin.reporting} />
        <html lang={lang} />
      </Helmet>

      <Reveal>
        <Link to="/admin/payments" className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className={`h-4 w-4 ${isRtl ? 'rotate-180' : ''}`} /> {t.admin.ordersManagement}
        </Link>
        <h1 className="font-display text-4xl sm:text-5xl">{t.admin.reporting}</h1>
      </Reveal>

      {/* Stat cards */}
      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map((c, i) => {
          const Icon = c.icon;
          return (
            <motion.div
              key={c.label}
              initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06 }}
              className="rounded-3xl border border-border bg-card p-6 shadow-sm"
            >
              <div className="flex items-center justify-between">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-secondary">
                  <Icon className={`h-5 w-5 ${c.color}`} strokeWidth={1.6} />
                </span>
                <span className="font-display text-2xl text-primary">
                  {c.money ? <CountUp value={c.value} /> : c.count ? <CountUp value={c.value} /> : <CountUp value={c.value} suffix={c.suffix} />}
                </span>
              </div>
              <p className="mt-3 text-sm text-muted-foreground">{c.label}</p>
              {c.money && <p className="text-xs text-muted-foreground">{fmt(c.value)}</p>}
            </motion.div>
          );
        })}
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        {/* Top products */}
        <section className="rounded-3xl border border-border bg-card p-6 shadow-sm">
          <h2 className="mb-4 flex items-center gap-2 font-display text-xl"><Award className="h-5 w-5 text-primary" /> {t.admin.topProducts}</h2>
          <div className="space-y-3">
            {stats.topProducts.length === 0 ? (
              <p className="text-sm text-muted-foreground">—</p>
            ) : stats.topProducts.map((p, i) => {
              const max = stats.topProducts[0]?.quantity || 1;
              return (
                <div key={p.name}>
                  <div className="flex items-center justify-between text-sm">
                    <span className="truncate">{i + 1}. {p.name}</span>
                    <span className="font-medium">{formatNumber(p.quantity)}</span>
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-secondary">
                    <div className="h-full rounded-full bg-primary" style={{ width: `${(p.quantity / max) * 100}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Top zones */}
        <section className="rounded-3xl border border-border bg-card p-6 shadow-sm">
          <h2 className="mb-4 flex items-center gap-2 font-display text-xl"><MapPin className="h-5 w-5 text-primary" /> {t.admin.topZones}</h2>
          <div className="space-y-3">
            {stats.topZones.length === 0 ? (
              <p className="text-sm text-muted-foreground">—</p>
            ) : stats.topZones.map((z, i) => {
              const max = stats.topZones[0]?.count || 1;
              return (
                <div key={z.zone}>
                  <div className="flex items-center justify-between text-sm">
                    <span className="truncate">{i + 1}. {z.zone}</span>
                    <span className="font-medium">{formatNumber(z.count)}</span>
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-secondary">
                    <div className="h-full rounded-full bg-[hsl(var(--olive))]" style={{ width: `${(z.count / max) * 100}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Summary */}
      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <SummaryCard label={t.admin.totalOrders} value={formatNumber(stats.totalOrders)} />
        <SummaryCard label={t.admin.successful} value={formatNumber(stats.paidCount)} />
        <SummaryCard label={t.admin.failed} value={formatNumber(stats.failedCount)} />
      </div>
    </div>
  );
}

function SummaryCard({ label, value }) {
  return (
    <div className="rounded-2xl border border-border bg-secondary/40 p-5 text-center">
      <p className="font-display text-3xl text-primary">{value}</p>
      <p className="mt-1 text-sm text-muted-foreground">{label}</p>
    </div>
  );
}

export default AdminReportingPage;
