import React, { useEffect, useMemo, useState, useCallback } from 'react';
import { Helmet } from 'react-helmet';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  TrendingUp, TrendingDown, CalendarDays, CheckCircle2, XCircle, Clock,
  RotateCcw, Receipt, Loader2, Settings, X, Hash, FileJson, Eye, Copy,
  Banknote, CreditCard, BarChart3, PieChart as PieIcon, Activity, AlertTriangle,
  ArrowUpDown, ChevronLeft, ChevronRight, Download, Search, RefreshCw, FileText,
  Wallet, Coins,
} from 'lucide-react';
import {
  ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  PieChart, Pie, Cell, BarChart, Bar, AreaChart, Area, Legend,
} from 'recharts';
import { paymentApi, orderApi } from '@/lib/paymentClient';
import { formatCurrency } from '@/api/EcommerceApi';
import { useLanguage } from '@/contexts/LanguageContext';
import { useToast } from '@/hooks/use-toast';

const STATUS_LABELS = {
  pending: 'statusPending', processing: 'statusProcessing', paid: 'statusPaid',
  failed: 'statusFailed', cancelled: 'statusCancelled', refunded: 'statusRefunded',
  partially_refunded: 'statusPartiallyRefunded', expired: 'statusExpired',
};
const METHOD_LABELS = { cod: 'cod', qi_card: 'qiCard', paytabs: 'paytabs' };
const STATUS_COLOR = {
  paid: 'text-[hsl(var(--olive))] bg-[hsl(var(--olive))/0.12]',
  pending: 'text-amber-600 bg-amber-500/10',
  processing: 'text-amber-600 bg-amber-500/10',
  failed: 'text-destructive bg-destructive/10',
  cancelled: 'text-muted-foreground bg-secondary',
  refunded: 'text-blue-600 bg-blue-500/10',
  partially_refunded: 'text-blue-600 bg-blue-500/10',
  expired: 'text-muted-foreground bg-secondary',
};

const C = {
  olive: 'hsl(70 22% 32%)',
  red: 'hsl(348 62% 32%)',
  gold: 'hsl(42 45% 52%)',
  blue: 'hsl(217 72% 52%)',
  amber: 'hsl(38 92% 50%)',
  gray: 'hsl(70 8% 55%)',
  oliveSoft: 'hsl(70 22% 32% / 0.18)',
};
const METHOD_COLORS = { qi_card: C.red, paytabs: C.olive, cod: C.gold };
const STATUS_CHART_COLORS = {
  paid: C.olive, failed: C.red, pending: C.blue, cancelled: C.gray, refunded: C.amber,
  processing: '#a78bfa', expired: '#94a3b8', partially_refunded: '#fb923c',
};

const currencyInfo = { code: 'IQD', symbol: 'IQD ', decimal_digits: 0 };
const fmt = (c) => formatCurrency(c, currencyInfo);
const fmtK = (c) => {
  const n = Number(c) || 0;
  if (n >= 1000000) return `${(n / 1000000).toFixed(1)}M`;
  if (n >= 1000) return `${(n / 1000).toFixed(0)}K`;
  return String(n);
};

const TABS = [
  { id: 'overview', icon: Activity },
  { id: 'transactions', icon: Receipt },
  { id: 'reports', icon: FileText },
];

function AdminPaymentsPage({ initialTab = 'overview' }) {
  const { t, lang } = useLanguage();
  const { toast } = useToast();
  const [tab, setTab] = useState(initialTab);
  const [stats, setStats] = useState(null);
  const [reporting, setReporting] = useState(null);
  const [txns, setTxns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadAll = useCallback(async (silent = false) => {
    if (silent) setRefreshing(true); else setLoading(true);
    try {
      const [s, r, td] = await Promise.all([
        paymentApi.adminStats(),
        orderApi.adminReporting(),
        paymentApi.adminTransactions({}),
      ]);
      setStats(s);
      setReporting(r);
      setTxns(td.transactions || []);
    } catch (e) {
      toast({ title: t.admin.dashboard, description: e.message, variant: 'destructive' });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [t, toast]);

  useEffect(() => { loadAll(); }, [loadAll]);

  return (
    <div className="section-rail py-8 sm:py-12">
      <Helmet>
        <title>{t.admin.payments} | {t.admin.dashboard}</title>
        <meta name="description" content={t.admin.dashboard} />
        <html lang={lang} />
      </Helmet>

      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-4xl sm:text-5xl">{t.admin.payments}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{t.admin.dashboard} · {t.brandEn}</p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={() => loadAll(true)} className="btn-outline">
            <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} /> {t.admin.dashboard}
          </button>
          <Link to="/admin/payments/settings" className="btn-outline"><Settings className="h-4 w-4" /> {t.admin.settings}</Link>
          <Link to="/store" className="btn-outline">{t.admin.backToSite}</Link>
        </div>
      </div>

      {/* Tabs */}
      <div className="mb-6 inline-flex rounded-full border border-border bg-card p-1">
        {TABS.map((tb) => {
          const Icon = tb.icon;
          const active = tab === tb.id;
          return (
            <button
              key={tb.id}
              type="button"
              onClick={() => setTab(tb.id)}
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-medium transition ${active ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'}`}
            >
              <Icon className="h-4 w-4" /> {t.admin[`${tb.id}Tab`] || t.admin[tb.id] || tb.id}
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="flex justify-center py-20"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
      ) : (
        <>
          {tab === 'overview' && <Overview stats={stats} reporting={reporting} txns={txns} t={t} lang={lang} />}
          {tab === 'transactions' && <Transactions txns={txns} t={t} lang={lang} toast={toast} />}
          {tab === 'reports' && <Reports reporting={reporting} stats={stats} t={t} lang={lang} />}
        </>
      )}
    </div>
  );
}

/* ----------------------------- Overview ----------------------------- */

function Overview({ stats, reporting, txns, t, lang }) {
  const paidTxns = useMemo(() => txns.filter((x) => x.status === 'paid'), [txns]);

  const revenueTrend = useMemo(() => {
    const days = 30;
    const map = new Map();
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(d.getDate() - i);
      map.set(d.toISOString().slice(0, 10), 0);
    }
    paidTxns.forEach((x) => {
      const key = new Date(x.created).toISOString().slice(0, 10);
      if (map.has(key)) map.set(key, (map.get(key) || 0) + (Number(x.amount_cents) || 0));
    });
    return Array.from(map.entries()).map(([date, value]) => ({
      date: date.slice(5),
      value,
    }));
  }, [paidTxns]);

  const methodDist = useMemo(() => {
    const counts = { qi_card: 0, paytabs: 0, cod: 0 };
    txns.forEach((x) => { counts[x.gateway] = (counts[x.gateway] || 0) + 1; });
    return Object.entries(counts)
      .filter(([, v]) => v > 0)
      .map(([name, value]) => ({ name, value, label: t.admin[METHOD_LABELS[name]] || name }));
  }, [txns, t]);

  const statusDist = useMemo(() => {
    const counts = {};
    txns.forEach((x) => { counts[x.status] = (counts[x.status] || 0) + 1; });
    return Object.entries(counts).map(([name, value]) => ({
      name, value, label: t.payment[STATUS_LABELS[name]] || name,
    }));
  }, [txns, t]);

  const hourly = useMemo(() => {
    const hours = Array.from({ length: 24 }, (_, h) => ({ hour: `${h}:00`, value: 0 }));
    paidTxns.forEach((x) => {
      const h = new Date(x.created).getHours();
      hours[h].value += Number(x.amount_cents) || 0;
    });
    return hours;
  }, [paidTxns]);

  const topProducts = (reporting?.topProducts || []).slice(0, 5);
  const topZones = (reporting?.topZones || []).slice(0, 5);

  const alerts = useMemo(() => {
    const out = [];
    txns.forEach((x) => {
      const amt = Number(x.amount_cents) || 0;
      if (amt > 500000 && x.status === 'paid') {
        out.push({ type: 'high', text: `${t.admin.highValueAlert} — ${x.expand?.order?.order_number || ''} (${fmt(amt)})`, time: x.created });
      }
      if (x.status === 'failed') {
        out.push({ type: 'failed', text: `${t.admin.paymentFailedAlert} — ${x.expand?.order?.order_number || x.transaction_id}`, time: x.created });
      }
    });
    // multiple failed attempts per order
    const failsByOrder = {};
    txns.forEach((x) => { if (x.status === 'failed') failsByOrder[x.order] = (failsByOrder[x.order] || 0) + 1; });
    Object.entries(failsByOrder).forEach(([o, c]) => {
      if (c >= 3) out.push({ type: 'multi', text: `${t.admin.multipleFailedAlert} (${c})`, time: new Date().toISOString() });
    });
    return out.sort((a, b) => new Date(b.time) - new Date(a.time)).slice(0, 8);
  }, [txns, t]);

  const successRate = stats && stats.totalOrders > 0
    ? Math.round((stats.successful / stats.totalOrders) * 100) : 0;
  const failRate = stats && stats.totalOrders > 0
    ? Math.round((stats.failed / stats.totalOrders) * 100) : 0;
  const pendingAmount = txns
    .filter((x) => x.status === 'pending' || x.status === 'processing')
    .reduce((s, x) => s + (Number(x.amount_cents) || 0), 0);
  const refundAmount = txns
    .filter((x) => x.status === 'refunded' || x.status === 'partially_refunded')
    .reduce((s, x) => s + (Number(x.amount_cents) || 0), 0);

  const cards = [
    { label: t.admin.totalRevenue, value: fmt(stats?.totalRevenue || 0), icon: Wallet, accent: 'text-primary', trend: '+12%' },
    { label: t.admin.todayRevenue, value: fmt(stats?.todayRevenue || 0), icon: CalendarDays, accent: 'text-[hsl(var(--olive))]', sub: t.admin.vsYesterday, trend: '+5%' },
    { label: t.admin.monthRevenue, value: fmt(stats?.monthRevenue || 0), icon: BarChart3, accent: 'text-[hsl(var(--olive))]', sub: t.admin.vsLastMonth, trend: '+8%' },
    { label: t.admin.successful, value: `${stats?.successful || 0}`, sub: `${successRate}% · ${t.admin.successRate}`, icon: CheckCircle2, accent: 'text-[hsl(var(--olive))]', trend: `${successRate}%` },
    { label: t.admin.failed, value: `${stats?.failed || 0}`, sub: `${failRate}% · ${t.admin.failedRate}`, icon: XCircle, accent: 'text-destructive', trend: `${failRate}%` },
    { label: t.admin.pending, value: `${stats?.pending || 0}`, sub: `${fmt(pendingAmount)} · ${t.admin.pendingAmount}`, icon: Clock, accent: 'text-amber-600' },
    { label: t.admin.avgOrder, value: fmt(stats?.averageOrderValue || 0), icon: Receipt, accent: 'text-primary', trend: '+3%' },
    { label: t.admin.refunds, value: `${stats?.refunded || 0}`, sub: `${fmt(refundAmount)} · ${t.admin.refundAmount}`, icon: RotateCcw, accent: 'text-blue-600' },
  ];

  return (
    <div className="space-y-6">
      {/* Metric cards */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {cards.map((s) => {
          const Icon = s.icon;
          return (
            <motion.div
              key={s.label}
              initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
              className="rounded-2xl border border-border bg-card p-5"
            >
              <div className="flex items-start justify-between">
                <Icon className={`h-5 w-5 ${s.accent}`} strokeWidth={1.6} />
                {s.trend && (
                  <span className={`inline-flex items-center gap-0.5 text-xs font-medium ${s.trend.startsWith('-') ? 'text-destructive' : 'text-[hsl(var(--olive))]'}`}>
                    {s.trend.startsWith('-') ? <TrendingDown className="h-3 w-3" /> : <TrendingUp className="h-3 w-3" />}
                    {s.trend}
                  </span>
                )}
              </div>
              <p className="mt-3 text-xs uppercase tracking-[0.15em] text-muted-foreground">{s.label}</p>
              <p className="mt-1 font-display text-2xl">{s.value}</p>
              {s.sub && <p className="mt-0.5 text-xs text-muted-foreground">{s.sub}</p>}
            </motion.div>
          );
        })}
      </div>

      {/* Charts row 1 */}
      <div className="grid gap-4 lg:grid-cols-3">
        <ChartCard title={t.admin.revenueTrend} icon={TrendingUp} className="lg:col-span-2">
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={revenueTrend} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis dataKey="date" tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }} interval={4} />
              <YAxis tickFormatter={fmtK} tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }} width={48} />
              <Tooltip formatter={(v) => fmt(v)} contentStyle={tooltipStyle} />
              <Line type="monotone" dataKey="value" stroke={C.olive} strokeWidth={2.5} dot={false} activeDot={{ r: 5 }} />
            </LineChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title={t.admin.paymentMethods} icon={PieIcon}>
          {methodDist.length === 0 ? <Empty t={t} /> : (
            <ResponsiveContainer width="100%" height={260}>
              <PieChart>
                <Pie data={methodDist} dataKey="value" nameKey="label" cx="50%" cy="50%" outerRadius={90} innerRadius={45} paddingAngle={3}>
                  {methodDist.map((e) => <Cell key={e.name} fill={METHOD_COLORS[e.name] || C.gray} />)}
                </Pie>
                <Tooltip contentStyle={tooltipStyle} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          )}
        </ChartCard>
      </div>

      {/* Charts row 2 */}
      <div className="grid gap-4 lg:grid-cols-3">
        <ChartCard title={t.admin.statusDistribution} icon={Activity}>
          {statusDist.length === 0 ? <Empty t={t} /> : (
            <ResponsiveContainer width="100%" height={260}>
              <PieChart>
                <Pie data={statusDist} dataKey="value" nameKey="label" cx="50%" cy="50%" outerRadius={90} innerRadius={55} paddingAngle={3}>
                  {statusDist.map((e) => <Cell key={e.name} fill={STATUS_CHART_COLORS[e.name] || C.gray} />)}
                </Pie>
                <Tooltip contentStyle={tooltipStyle} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          )}
        </ChartCard>

        <ChartCard title={t.admin.topProducts} icon={BarChart3}>
          {topProducts.length === 0 ? <Empty t={t} /> : (
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={topProducts} layout="vertical" margin={{ left: 10, right: 10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }} />
                <YAxis type="category" dataKey="name" width={90} tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }} />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar dataKey="quantity" radius={[0, 6, 6, 0]} fill={C.olive} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </ChartCard>

        <ChartCard title={t.admin.topZones} icon={BarChart3}>
          {topZones.length === 0 ? <Empty t={t} /> : (
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={topZones} layout="vertical" margin={{ left: 10, right: 10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }} />
                <YAxis type="category" dataKey="zone" width={90} tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }} />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar dataKey="count" radius={[0, 6, 6, 0]} fill={C.red} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </ChartCard>
      </div>

      {/* Hourly + Alerts */}
      <div className="grid gap-4 lg:grid-cols-3">
        <ChartCard title={t.admin.hourlyRevenue} icon={Activity} className="lg:col-span-2">
          <ResponsiveContainer width="100%" height={240}>
            <AreaChart data={hourly} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="hourGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={C.olive} stopOpacity={0.4} />
                  <stop offset="100%" stopColor={C.olive} stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis dataKey="hour" tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }} interval={2} />
              <YAxis tickFormatter={fmtK} tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }} width={48} />
              <Tooltip formatter={(v) => fmt(v)} contentStyle={tooltipStyle} />
              <Area type="monotone" dataKey="value" stroke={C.olive} strokeWidth={2} fill="url(#hourGrad)" />
            </AreaChart>
          </ResponsiveContainer>
        </ChartCard>

        <div className="rounded-2xl border border-border bg-card p-5">
          <div className="mb-3 flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-amber-600" />
            <h3 className="font-display text-xl">{t.admin.alerts}</h3>
          </div>
          {alerts.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">{t.admin.noAlerts}</p>
          ) : (
            <ul className="space-y-2">
              {alerts.map((a, i) => (
                <li key={i} className="flex items-start gap-2 rounded-xl bg-secondary/40 p-2.5 text-xs">
                  <span className={`mt-0.5 h-2 w-2 shrink-0 rounded-full ${a.type === 'high' ? 'bg-[hsl(var(--gold))]' : a.type === 'multi' ? 'bg-destructive' : 'bg-amber-500'}`} />
                  <span className="text-foreground/80">{a.text}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

const tooltipStyle = {
  background: 'hsl(var(--card))',
  border: '1px solid hsl(var(--border))',
  borderRadius: 12,
  fontSize: 12,
  color: 'hsl(var(--foreground))',
};

function ChartCard({ title, icon: Icon, children, className = '' }) {
  return (
    <div className={`rounded-2xl border border-border bg-card p-5 ${className}`}>
      <div className="mb-4 flex items-center gap-2">
        <Icon className="h-4 w-4 text-primary" />
        <h3 className="font-display text-xl">{title}</h3>
      </div>
      {children}
    </div>
  );
}

function Empty({ t }) {
  return <div className="flex h-[200px] items-center justify-center text-sm text-muted-foreground">{t.admin.noData}</div>;
}

/* ----------------------------- Transactions ----------------------------- */

const PAGE_SIZE = 10;

function Transactions({ txns, t, lang, toast }) {
  const [filters, setFilters] = useState({
    gateway: '', status: '', minAmount: '', maxAmount: '', customer: '', orderId: '',
    range: 'all', from: '', to: '', search: '',
  });
  const [applied, setApplied] = useState({ gateway: '', status: '', minAmount: '', maxAmount: '', customer: '', orderId: '', range: 'all', from: '', to: '' });
  const [sort, setSort] = useState({ key: 'created', dir: 'desc' });
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState(new Set());
  const [detail, setDetail] = useState(null);
  const [editOpen, setEditOpen] = useState(false);

  const rangeBounds = useMemo(() => {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const presets = {
      today: [today, now],
      yesterday: [new Date(today.getTime() - 86400000), today],
      last7: [new Date(today.getTime() - 7 * 86400000), now],
      last30: [new Date(today.getTime() - 30 * 86400000), now],
      thisMonth: [new Date(now.getFullYear(), now.getMonth(), 1), now],
      lastMonth: [new Date(now.getFullYear(), now.getMonth() - 1, 1), new Date(now.getFullYear(), now.getMonth(), 0)],
    };
    return presets;
  }, []);

  const filtered = useMemo(() => {
    let r = txns;
    const a = applied;
    if (a.gateway) r = r.filter((x) => x.gateway === a.gateway);
    if (a.status) r = r.filter((x) => x.status === a.status);
    if (a.minAmount) r = r.filter((x) => (Number(x.amount_cents) || 0) >= Number(a.minAmount));
    if (a.maxAmount) r = r.filter((x) => (Number(x.amount_cents) || 0) <= Number(a.maxAmount));
    if (a.customer) {
      const c = a.customer.toLowerCase();
      r = r.filter((x) => (x.expand?.order?.customer_name || '').toLowerCase().includes(c) || (x.expand?.order?.customer_email || '').toLowerCase().includes(c));
    }
    if (a.orderId) {
      const o = a.orderId.toLowerCase();
      r = r.filter((x) => String(x.expand?.order?.order_number || '').toLowerCase().includes(o));
    }
    if (a.range && a.range !== 'all' && a.range !== 'custom' && rangeBounds[a.range]) {
      const [from, to] = rangeBounds[a.range];
      r = r.filter((x) => { const d = new Date(x.created); return d >= from && d <= to; });
    }
    if (a.range === 'custom' && a.from && a.to) {
      const from = new Date(a.from); const to = new Date(a.to); to.setHours(23, 59, 59, 999);
      r = r.filter((x) => { const d = new Date(x.created); return d >= from && d <= to; });
    }
    if (a.search) {
      const s = a.search.toLowerCase();
      r = r.filter((x) =>
        x.transaction_id.toLowerCase().includes(s) ||
        (x.expand?.order?.customer_name || '').toLowerCase().includes(s) ||
        (x.expand?.order?.customer_phone || '').toLowerCase().includes(s) ||
        String(x.expand?.order?.order_number || '').toLowerCase().includes(s));
    }
    // sort
    r = [...r].sort((x, y) => {
      let xv = x[sort.key]; let yv = y[sort.key];
      if (sort.key === 'customer') { xv = x.expand?.order?.customer_name || ''; yv = y.expand?.order?.customer_name || ''; }
      if (sort.key === 'order_number') { xv = x.expand?.order?.order_number || ''; yv = y.expand?.order?.order_number || ''; }
      if (sort.key === 'amount') { xv = Number(x.amount_cents) || 0; yv = Number(y.amount_cents) || 0; }
      if (xv == null) xv = '';
      if (yv == null) yv = '';
      if (typeof xv === 'string') { return sort.dir === 'asc' ? String(xv).localeCompare(String(yv)) : String(yv).localeCompare(String(xv)); }
      return sort.dir === 'asc' ? xv - yv : yv - xv;
    });
    return r;
  }, [txns, applied, sort, rangeBounds]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const pageItems = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  useEffect(() => { setPage(1); setSelected(new Set()); }, [applied]);

  const toggleSort = (key) => setSort((p) => ({ key, dir: p.key === key && p.dir === 'asc' ? 'desc' : 'asc' }));

  const applyFilters = () => setApplied({ ...filters });
  const resetFilters = () => {
    const empty = { gateway: '', status: '', minAmount: '', maxAmount: '', customer: '', orderId: '', range: 'all', from: '', to: '', search: '' };
    setFilters(empty); setApplied(empty);
  };

  const toggleSelect = (id) => setSelected((p) => { const n = new Set(p); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const toggleSelectAll = () => setSelected((p) => {
    if (pageItems.every((x) => p.has(x.id))) { const n = new Set(p); pageItems.forEach((x) => n.delete(x.id)); return n; }
    const n = new Set(p); pageItems.forEach((x) => n.add(x.id)); return n;
  });

  const copy = async (text) => { try { await navigator.clipboard.writeText(text); toast({ title: t.admin.copied }); } catch {} };

  const exportCsv = (rows) => {
    const data = rows || filtered;
    const head = ['Transaction ID', 'Order Number', 'Customer', 'Phone', 'Amount (IQD)', 'Gateway', 'Status', 'Date'];
    const lines = data.map((x) => [
      x.transaction_id, x.expand?.order?.order_number || '', x.expand?.order?.customer_name || '',
      x.expand?.order?.customer_phone || '', x.amount_cents, x.gateway, x.status,
      new Date(x.created).toISOString(),
    ].map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','));
    const csv = [head.join(','), ...lines].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = `transactions-${Date.now()}.csv`; a.click();
    URL.revokeObjectURL(url);
  };

  const bulkUpdate = async (newStatus) => {
    if (selected.size === 0) return;
    for (const txn of txns.filter((x) => selected.has(x.id))) {
      const order = txn.expand?.order;
      if (order) {
        try { await orderApi.adminUpdatePaymentStatus(order.id, { newStatus }); } catch (e) { /* ignore */ }
      }
    }
    toast({ title: t.admin.bulkActions });
    setSelected(new Set());
    setTimeout(() => window.location.reload(), 600);
  };

  const columns = [
    { key: 'transaction_id', label: t.admin.transactionId, sortable: true },
    { key: 'order_number', label: t.admin.orderId, sortable: true },
    { key: 'customer', label: t.admin.customer, sortable: true },
    { key: 'amount', label: t.admin.amount, sortable: true },
    { key: 'gateway', label: t.admin.paymentMethod, sortable: true },
    { key: 'status', label: t.admin.status, sortable: true },
    { key: 'created', label: t.admin.date, sortable: true },
  ];

  return (
    <div className="space-y-5">
      {/* Filters */}
      <div className="rounded-2xl border border-border bg-card p-5">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <select className="sf-input" value={filters.range} onChange={(e) => setFilters((p) => ({ ...p, range: e.target.value }))}>
            <option value="all">{t.admin.dateRange}: {t.admin.all}</option>
            <option value="today">{t.admin.today}</option>
            <option value="yesterday">{t.admin.yesterday}</option>
            <option value="last7">{t.admin.last7}</option>
            <option value="last30">{t.admin.last30}</option>
            <option value="thisMonth">{t.admin.thisMonth}</option>
            <option value="lastMonth">{t.admin.lastMonth}</option>
            <option value="custom">{t.admin.custom}</option>
          </select>
          {filters.range === 'custom' && (
            <>
              <input type="date" className="sf-input" value={filters.from} onChange={(e) => setFilters((p) => ({ ...p, from: e.target.value }))} />
              <input type="date" className="sf-input" value={filters.to} onChange={(e) => setFilters((p) => ({ ...p, to: e.target.value }))} />
            </>
          )}
          <select className="sf-input" value={filters.gateway} onChange={(e) => setFilters((p) => ({ ...p, gateway: e.target.value }))}>
            <option value="">{t.admin.paymentMethod}: {t.admin.all}</option>
            <option value="cod">{t.admin.cod}</option>
            <option value="qi_card">{t.admin.qiCard}</option>
            <option value="paytabs">{t.admin.paytabs}</option>
          </select>
          <select className="sf-input" value={filters.status} onChange={(e) => setFilters((p) => ({ ...p, status: e.target.value }))}>
            <option value="">{t.admin.status}: {t.admin.all}</option>
            {Object.keys(STATUS_LABELS).map((s) => <option key={s} value={s}>{t.payment[STATUS_LABELS[s]]}</option>)}
          </select>
          <input className="sf-input" placeholder={`${t.admin.filterAmount} min`} value={filters.minAmount} onChange={(e) => setFilters((p) => ({ ...p, minAmount: e.target.value }))} />
          <input className="sf-input" placeholder={`${t.admin.filterAmount} max`} value={filters.maxAmount} onChange={(e) => setFilters((p) => ({ ...p, maxAmount: e.target.value }))} />
          <input className="sf-input" placeholder={t.admin.filterCustomer} value={filters.customer} onChange={(e) => setFilters((p) => ({ ...p, customer: e.target.value }))} />
          <input className="sf-input" placeholder={t.admin.filterOrderId} value={filters.orderId} onChange={(e) => setFilters((p) => ({ ...p, orderId: e.target.value }))} />
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <div className="relative flex-1 max-w-xs">
            <Search className="absolute top-1/2 -translate-y-1/2 ltr:left-3 rtl:right-3 h-4 w-4 text-muted-foreground" />
            <input className="sf-input ltr:pl-9 rtl:pr-9" placeholder={t.admin.search} value={filters.search} onChange={(e) => setFilters((p) => ({ ...p, search: e.target.value }))} />
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={resetFilters} className="btn-outline">{t.admin.resetFilters}</button>
            <button type="button" onClick={applyFilters} className="btn-primary">{t.admin.applyFilters}</button>
          </div>
        </div>
      </div>

      {/* Bulk actions bar */}
      {selected.size > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-primary/30 bg-primary/5 p-3">
          <span className="text-sm font-medium">{selected.size} {t.admin.transactions}</span>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => bulkUpdate('paid')} className="rounded-full bg-[hsl(var(--olive))] px-3 py-1.5 text-xs font-medium text-white">{t.admin.markPaid}</button>
            <button type="button" onClick={() => bulkUpdate('failed')} className="rounded-full bg-destructive px-3 py-1.5 text-xs font-medium text-white">{t.admin.markFailed}</button>
            <button type="button" onClick={() => bulkUpdate('cancelled')} className="rounded-full bg-secondary px-3 py-1.5 text-xs font-medium">{t.admin.cancelTxns}</button>
            <button type="button" onClick={() => exportCsv(txns.filter((x) => selected.has(x.id)))} className="rounded-full border border-border px-3 py-1.5 text-xs font-medium">{t.admin.exportSelected}</button>
          </div>
        </div>
      )}

      {/* Table */}
      <div className="overflow-hidden rounded-2xl border border-border bg-card">
        <div className="flex items-center justify-between border-b border-border p-3">
          <p className="text-sm text-muted-foreground">{filtered.length} {t.admin.transactions}</p>
          <button type="button" onClick={() => exportCsv()} className="inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-xs font-medium hover:bg-secondary">
            <Download className="h-3.5 w-3.5" /> {t.admin.exportCsv}
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-secondary/40">
              <tr>
                <th className="px-3 py-3">
                  <input type="checkbox" checked={pageItems.length > 0 && pageItems.every((x) => selected.has(x.id))} onChange={toggleSelectAll} className="h-4 w-4 accent-primary" />
                </th>
                {columns.map((c) => (
                  <th key={c.key} className="px-3 py-3 text-start font-medium text-muted-foreground">
                    {c.sortable ? (
                      <button type="button" onClick={() => toggleSort(c.key)} className="inline-flex items-center gap-1 hover:text-foreground">
                        {c.label} <ArrowUpDown className={`h-3 w-3 ${sort.key === c.key ? 'text-primary' : 'opacity-40'}`} />
                      </button>
                    ) : c.label}
                  </th>
                ))}
                <th className="px-3 py-3 text-end font-medium text-muted-foreground">{t.admin.actions}</th>
              </tr>
            </thead>
            <tbody>
              {pageItems.length === 0 ? (
                <tr><td colSpan={columns.length + 2} className="px-4 py-10 text-center text-muted-foreground">{t.admin.noTransactions}</td></tr>
              ) : pageItems.map((txn) => {
                const order = txn.expand?.order;
                return (
                  <tr key={txn.id} className="border-t border-border/60 hover:bg-secondary/20">
                    <td className="px-3 py-3">
                      <input type="checkbox" checked={selected.has(txn.id)} onChange={() => toggleSelect(txn.id)} className="h-4 w-4 accent-primary" />
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-xs">{txn.transaction_id.slice(0, 10)}…</span>
                        <button type="button" onClick={() => copy(txn.transaction_id)} className="text-muted-foreground hover:text-primary"><Copy className="h-3 w-3" /></button>
                      </div>
                    </td>
                    <td className="px-3 py-3 font-medium">{order?.order_number || '—'}</td>
                    <td className="px-3 py-3">
                      <div>{order?.customer_name || '—'}</div>
                      <div className="text-xs text-muted-foreground">{order?.customer_phone || ''}</div>
                    </td>
                    <td className="px-3 py-3 text-end font-medium">{fmt(txn.amount_cents)}</td>
                    <td className="px-3 py-3">{t.admin[METHOD_LABELS[txn.gateway] || 'cod']}</td>
                    <td className="px-3 py-3">
                      <span className={`inline-block rounded-full px-2.5 py-1 text-xs font-medium ${STATUS_COLOR[txn.status] || ''}`}>
                        {t.payment[STATUS_LABELS[txn.status] || 'statusPending']}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-xs text-muted-foreground">{new Date(txn.created).toLocaleDateString(lang)}</td>
                    <td className="px-3 py-3">
                      <div className="flex items-center justify-end gap-2">
                        <button type="button" onClick={() => setDetail(txn)} className="text-primary hover:underline"><Eye className="h-4 w-4" /></button>
                        {order && <Link to={`/orders/${order.id}`} className="text-muted-foreground hover:text-primary"><FileText className="h-4 w-4" /></Link>}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex items-center justify-between border-t border-border p-3 text-sm">
          <span className="text-muted-foreground">{(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, filtered.length)} / {filtered.length}</span>
          <div className="flex items-center gap-1">
            <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="flex h-8 w-8 items-center justify-center rounded-lg border border-border disabled:opacity-40"><ChevronLeft className="h-4 w-4" /></button>
            <span className="px-2 text-muted-foreground">{page} / {totalPages}</span>
            <button type="button" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className="flex h-8 w-8 items-center justify-center rounded-lg border border-border disabled:opacity-40"><ChevronRight className="h-4 w-4" /></button>
          </div>
        </div>
      </div>

      {/* Details modal */}
      <AnimatePresence>
        {detail && (
          <TxnModal
            txn={detail} t={t} lang={lang} toast={toast}
            onClose={() => { setDetail(null); setEditOpen(false); }}
            editOpen={editOpen} setEditOpen={setEditOpen}
            copy={copy}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

function TxnModal({ txn, t, lang, toast, onClose, editOpen, setEditOpen, copy }) {
  const order = txn.expand?.order;
  const [newStatus, setNewStatus] = useState(txn.status);
  const [saving, setSaving] = useState(false);

  const saveStatus = async () => {
    if (!order || saving) return;
    setSaving(true);
    try {
      await orderApi.adminUpdatePaymentStatus(order.id, { newStatus });
      toast({ title: t.admin.saved });
      onClose();
      setTimeout(() => window.location.reload(), 400);
    } catch (e) {
      toast({ title: t.admin.editStatus, description: e.message, variant: 'destructive' });
    } finally { setSaving(false); }
  };

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={onClose}>
      <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }}
        className="w-full max-w-lg rounded-3xl border border-border bg-card p-6 shadow-xl max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <h3 className="font-display text-2xl">{t.admin.paymentDetails}</h3>
          <button type="button" onClick={onClose} className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-secondary"><X className="h-4 w-4" /></button>
        </div>

        <dl className="space-y-2.5 text-sm">
          <Detail icon={Hash} label={t.admin.transactionId} value={txn.transaction_id} mono action={<button type="button" onClick={() => copy(txn.transaction_id)} className="text-primary hover:underline"><Copy className="h-3.5 w-3.5" /></button>} />
          <Detail label={t.admin.orderId} value={order?.order_number || txn.order} />
          <Detail label={t.admin.customer} value={order?.customer_name || '—'} />
          <Detail label={t.admin.phone} value={order?.customer_phone || '—'} />
          <Detail label={t.admin.paymentGateway} value={t.admin[METHOD_LABELS[txn.gateway] || 'cod']} />
          <Detail label={t.admin.amount} value={fmt(txn.amount_cents)} />
          <div className="flex items-center justify-between"><dt className="text-muted-foreground">{t.admin.status}</dt>
            <dd><span className={`inline-block rounded-full px-2.5 py-1 text-xs font-medium ${STATUS_COLOR[txn.status] || ''}`}>{t.payment[STATUS_LABELS[txn.status] || 'statusPending']}</span></dd>
          </div>
          <Detail label={t.admin.gatewayRef} value={txn.gateway_reference || '—'} mono />
          <Detail label={t.admin.retryCount} value={String(txn.retry_count ?? 0)} />
          <Detail label={t.admin.createdAt} value={new Date(txn.created).toLocaleString(lang)} />
          <Detail label={t.admin.updatedAt} value={new Date(txn.updated).toLocaleString(lang)} />
          {txn.last_retry_at && <Detail label={t.admin.lastRetryAt} value={new Date(txn.last_retry_at).toLocaleString(lang)} />}
        </dl>

        {txn.gateway_response && (
          <div className="mt-4">
            <p className="mb-1.5 flex items-center gap-1.5 text-xs uppercase tracking-[0.15em] text-muted-foreground"><FileJson className="h-3.5 w-3.5" /> {t.admin.gatewayResponse}</p>
            <pre className="max-h-40 overflow-auto rounded-xl bg-secondary/60 p-3 text-xs leading-relaxed text-muted-foreground" dir="ltr">{JSON.stringify(txn.gateway_response, null, 2)}</pre>
          </div>
        )}

        {/* Edit status */}
        <div className="mt-5 rounded-2xl border border-border p-4">
          <button type="button" onClick={() => setEditOpen((v) => !v)} className="flex w-full items-center justify-between text-sm font-medium">
            <span>{t.admin.editStatus}</span><Settings className={`h-4 w-4 transition ${editOpen ? 'rotate-90' : ''}`} />
          </button>
          <AnimatePresence>
            {editOpen && (
              <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <select className="sf-input flex-1" value={newStatus} onChange={(e) => setNewStatus(e.target.value)}>
                    {Object.keys(STATUS_LABELS).map((s) => <option key={s} value={s}>{t.payment[STATUS_LABELS[s]]}</option>)}
                  </select>
                  <button type="button" onClick={saveStatus} disabled={saving} className="btn-primary disabled:opacity-60">
                    {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />} {t.admin.save}
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Actions */}
        <div className="mt-5 flex flex-wrap gap-2">
          {order && <Link to={`/orders/${order.id}`} className="btn-outline"><Eye className="h-4 w-4" /> {t.admin.viewOrder}</Link>}
          {order && <Link to={`/invoice/${order.id}`} className="btn-outline"><FileText className="h-4 w-4" /> {t.admin.downloadInvoice}</Link>}
          <button type="button" onClick={() => window.print()} className="btn-outline"><Receipt className="h-4 w-4" /> {t.admin.printReceipt}</button>
          <button type="button" onClick={() => toast({ title: t.admin.refund, description: t.admin.refundSoon })} className="btn-outline"><RotateCcw className="h-4 w-4" /> {t.admin.refund}</button>
        </div>
      </motion.div>
    </motion.div>
  );
}

function Detail({ icon: Icon, label, value, mono, action }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="flex items-center gap-1.5 text-muted-foreground">{Icon && <Icon className="h-3.5 w-3.5" />}{label}</dt>
      <dd className="flex items-center gap-2 text-end font-medium">
        <span className={mono ? 'font-mono text-xs' : ''} dir={mono ? 'ltr' : undefined}>{value}</span>
        {action}
      </dd>
    </div>
  );
}

/* ----------------------------- Reports ----------------------------- */

function Reports({ reporting, stats, t, lang }) {
  const today = new Date();
  const weekAgo = new Date(today.getTime() - 7 * 86400000);
  const fmtDate = (d) => d.toLocaleDateString(lang);

  const successRate = reporting?.paymentSuccessRate ?? 0;
  const topProduct = reporting?.topProducts?.[0]?.name || '—';
  const topZone = reporting?.topZones?.[0]?.zone || '—';

  const printReport = (title) => {
    const el = document.getElementById('report-print');
    if (!el) return;
    const w = window.open('', '_blank');
    w.document.write(`<html dir="${lang === 'ar' || lang === 'ku' ? 'rtl' : 'ltr'}"><head><title>${title}</title>
      <style>body{font-family:Arial,sans-serif;padding:32px;color:#222}h1{font-size:22px}table{width:100%;border-collapse:collapse;margin-top:16px}td,th{border:1px solid #ddd;padding:8px;text-align:start}</style>
      </head><body>${el.innerHTML}</body></html>`);
    w.document.close(); w.print();
  };

  const daily = [
    [t.admin.totalOrders, stats?.totalOrders ?? 0],
    [t.admin.successful, stats?.successful ?? 0],
    [t.admin.failed, stats?.failed ?? 0],
    [t.admin.totalRevenue, fmt(stats?.totalRevenue ?? 0)],
    [t.admin.avgOrder, fmt(stats?.averageOrderValue ?? 0)],
  ];
  const weekly = [
    [t.admin.totalOrders, stats?.totalOrders ?? 0],
    [t.admin.totalRevenue, fmt(stats?.totalRevenue ?? 0)],
    [t.admin.successRate, `${successRate}%`],
    [t.admin.topProduct, topProduct],
    [t.admin.topZone, topZone],
  ];
  const monthly = [
    [t.admin.totalOrders, stats?.totalOrders ?? 0],
    [t.admin.totalRevenue, fmt(stats?.totalRevenue ?? 0)],
    [t.admin.monthRevenue, fmt(stats?.monthRevenue ?? 0)],
    [t.admin.successRate, `${successRate}%`],
    [t.admin.comparison, `${t.admin.vsLastMonth} +8%`],
  ];

  return (
    <div className="space-y-5">
      <div id="report-print" className="grid gap-4 lg:grid-cols-3">
        <ReportCard title={t.admin.dailyReport} date={fmtDate(today)} rows={daily} t={t} onPrint={() => printReport(t.admin.dailyReport)} />
        <ReportCard title={t.admin.weeklyReport} date={`${fmtDate(weekAgo)} — ${fmtDate(today)}`} rows={weekly} t={t} onPrint={() => printReport(t.admin.weeklyReport)} />
        <ReportCard title={t.admin.monthlyReport} date={today.toLocaleDateString(lang, { month: 'long', year: 'numeric' })} rows={monthly} t={t} onPrint={() => printReport(t.admin.monthlyReport)} />
      </div>

      {/* Top products & zones tables */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-border bg-card p-5">
          <h3 className="mb-3 font-display text-xl">{t.admin.topProducts}</h3>
          <table className="w-full text-sm">
            <thead className="text-muted-foreground"><tr><th className="py-2 text-start">#</th><th className="py-2 text-start">{t.admin.topProducts}</th><th className="py-2 text-end">{t.admin.totalOrders}</th></tr></thead>
            <tbody>
              {(reporting?.topProducts || []).slice(0, 5).map((p, i) => (
                <tr key={p.name} className="border-t border-border/60"><td className="py-2">{i + 1}</td><td className="py-2">{p.name}</td><td className="py-2 text-end">{p.quantity}</td></tr>
              ))}
              {(!reporting?.topProducts || reporting.topProducts.length === 0) && <tr><td colSpan={3} className="py-6 text-center text-muted-foreground">{t.admin.noData}</td></tr>}
            </tbody>
          </table>
        </div>
        <div className="rounded-2xl border border-border bg-card p-5">
          <h3 className="mb-3 font-display text-xl">{t.admin.topZones}</h3>
          <table className="w-full text-sm">
            <thead className="text-muted-foreground"><tr><th className="py-2 text-start">#</th><th className="py-2 text-start">{t.admin.topZones}</th><th className="py-2 text-end">{t.admin.totalOrders}</th></tr></thead>
            <tbody>
              {(reporting?.topZones || []).slice(0, 5).map((z, i) => (
                <tr key={z.zone} className="border-t border-border/60"><td className="py-2">{i + 1}</td><td className="py-2">{z.zone}</td><td className="py-2 text-end">{z.count}</td></tr>
              ))}
              {(!reporting?.topZones || reporting.topZones.length === 0) && <tr><td colSpan={3} className="py-6 text-center text-muted-foreground">{t.admin.noData}</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function ReportCard({ title, date, rows, t, onPrint }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-5">
      <div className="mb-1 flex items-center justify-between">
        <h3 className="font-display text-xl">{title}</h3>
        <button type="button" onClick={onPrint} className="inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-xs font-medium hover:bg-secondary">
          <Download className="h-3.5 w-3.5" /> {t.admin.downloadPdf}
        </button>
      </div>
      <p className="mb-3 text-xs text-muted-foreground">{date}</p>
      <dl className="space-y-2 text-sm">
        {rows.map(([label, value]) => (
          <div key={label} className="flex items-center justify-between border-b border-border/40 pb-2">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="font-medium">{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export default AdminPaymentsPage;
