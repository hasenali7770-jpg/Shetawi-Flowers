import React, { useEffect, useState } from 'react';
import { Helmet } from 'react-helmet';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Loader2, Package, BarChart3, Settings, ChevronDown, Save, ExternalLink } from 'lucide-react';
import { orderApi } from '@/lib/paymentClient';
import { useLanguage } from '@/contexts/LanguageContext';
import { formatCurrency } from '@/api/EcommerceApi';
import { useToast } from '@/hooks/use-toast';
import Reveal from '@/components/Reveal';
import { StatusBadge, PaymentStatusBadge } from '@/components/OrderStatusBadges';

const ORDER_STATUSES = ['new', 'confirmed', 'preparing', 'designing_bouquet', 'ready', 'out_for_delivery', 'delivered', 'cancelled'];
const PAYMENT_STATUSES = ['pending', 'processing', 'paid', 'failed', 'cancelled', 'refunded', 'partially_refunded', 'expired'];

function AdminOrdersPage() {
  const { t, lang } = useLanguage();
  const { toast } = useToast();

  const [orders, setOrders] = useState(null);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState('');
  const [filterPayment, setFilterPayment] = useState('');
  const [editing, setEditing] = useState(null); // { id, type, value, reason, notes }
  const [saving, setSaving] = useState(false);

  const load = () => {
    setLoading(true);
    const params = {};
    if (filterStatus) params.status = filterStatus;
    if (filterPayment) params.paymentStatus = filterPayment;
    orderApi.adminAllOrders(params)
      .then((d) => setOrders(d.orders))
      .catch(() => setOrders([]))
      .finally(() => setLoading(false));
  };

  useEffect(load, [filterStatus, filterPayment]);

  const currencyInfo = { code: 'IQD', symbol: 'IQD ', decimal_digits: 0 };
  const fmt = (c) => formatCurrency(c || 0, currencyInfo);

  const openEditor = (order, type) => setEditing({
    id: order.id,
    type,
    value: type === 'order' ? order.order_status : order.payment_status,
    reason: '',
    notes: order.notes_from_admin || '',
  });

  const saveEdit = async () => {
    if (!editing) return;
    setSaving(true);
    try {
      if (editing.type === 'order') {
        await orderApi.adminUpdateStatus(editing.id, { newStatus: editing.value, notes: editing.notes });
      } else {
        await orderApi.adminUpdatePaymentStatus(editing.id, { newStatus: editing.value });
      }
      toast({ title: t.admin.saved });
      setEditing(null);
      load();
    } catch (err) {
      toast({ title: err.message, variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="section-rail py-10 sm:py-16">
      <Helmet>
        <title>{t.admin.ordersManagement} | {t.brand}</title>
        <meta name="description" content={t.admin.ordersManagement} />
        <html lang={lang} />
      </Helmet>

      <Reveal>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="font-display text-4xl sm:text-5xl">{t.admin.ordersManagement}</h1>
          <div className="flex gap-2">
            <Link to="/admin/reporting" className="btn-outline px-5 py-2 text-sm"><BarChart3 className="h-4 w-4" /> {t.admin.reporting}</Link>
            <Link to="/admin/payments/settings" className="btn-outline px-5 py-2 text-sm"><Settings className="h-4 w-4" /> {t.admin.settings}</Link>
          </div>
        </div>
      </Reveal>

      {/* Filters */}
      <div className="mt-6 flex flex-wrap gap-3">
        <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)} className="sf-input max-w-[200px]">
          <option value="">{t.admin.filterStatus}: {t.admin.all}</option>
          {ORDER_STATUSES.map((s) => <option key={s} value={s}>{t.orders.status[s]}</option>)}
        </select>
        <select value={filterPayment} onChange={(e) => setFilterPayment(e.target.value)} className="sf-input max-w-[220px]">
          <option value="">{t.admin.filterPaymentStatus}: {t.admin.all}</option>
          {PAYMENT_STATUSES.map((s) => <option key={s} value={s}>{t.orders.paymentStatus[s]}</option>)}
        </select>
      </div>

      {/* Table */}
      <div className="mt-6 overflow-x-auto rounded-3xl border border-border bg-card shadow-sm">
        <table className="w-full min-w-[820px] text-sm">
          <thead className="bg-secondary/50 text-start">
            <tr className="text-muted-foreground">
              <th className="px-4 py-3 text-start font-medium">{t.admin.orderId}</th>
              <th className="px-4 py-3 text-start font-medium">{t.admin.customer}</th>
              <th className="px-4 py-3 text-start font-medium">{t.admin.orderStatus}</th>
              <th className="px-4 py-3 text-start font-medium">{t.admin.paymentStatus}</th>
              <th className="px-4 py-3 text-start font-medium">{t.admin.total}</th>
              <th className="px-4 py-3 text-start font-medium">{t.admin.date}</th>
              <th className="px-4 py-3 text-start font-medium">{t.admin.actions}</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={7} className="px-4 py-12 text-center text-muted-foreground"><Loader2 className="mx-auto h-6 w-6 animate-spin" /></td></tr>
            ) : !orders || orders.length === 0 ? (
              <tr><td colSpan={7} className="px-4 py-12 text-center text-muted-foreground">{t.admin.noOrders}</td></tr>
            ) : orders.map((o, i) => (
              <motion.tr key={o.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.03 }} className="border-t border-border hover:bg-secondary/30">
                <td className="px-4 py-3">
                  <Link to={`/orders/${o.id}`} className="font-medium text-primary hover:underline">{o.order_number}</Link>
                </td>
                <td className="px-4 py-3">
                  <p className="font-medium">{o.customer_name}</p>
                  <p className="text-xs text-muted-foreground" dir="ltr">{o.customer_phone}</p>
                </td>
                <td className="px-4 py-3"><StatusBadge status={o.order_status} /></td>
                <td className="px-4 py-3"><PaymentStatusBadge status={o.payment_status} /></td>
                <td className="px-4 py-3 font-semibold">{fmt(o.total_cents)}</td>
                <td className="px-4 py-3 text-xs text-muted-foreground">{new Date(o.created).toLocaleDateString(lang === 'ar' ? 'ar-IQ' : lang === 'ku' ? 'ku-IQ' : 'en-GB')}</td>
                <td className="px-4 py-3">
                  <div className="flex flex-col gap-1.5">
                    <button onClick={() => openEditor(o, 'order')} className="inline-flex items-center gap-1 rounded-lg bg-secondary px-3 py-1.5 text-xs hover:bg-secondary/70">
                      <ChevronDown className="h-3 w-3" /> {t.admin.updateStatus}
                    </button>
                    <button onClick={() => openEditor(o, 'payment')} className="inline-flex items-center gap-1 rounded-lg bg-secondary px-3 py-1.5 text-xs hover:bg-secondary/70">
                      <ChevronDown className="h-3 w-3" /> {t.admin.updatePaymentStatus}
                    </button>
                  </div>
                </td>
              </motion.tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Edit modal */}
      <AnimatePresence>
        {editing && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
            onClick={() => setEditing(null)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }}
              className="w-full max-w-md rounded-3xl border border-border bg-card p-6 shadow-xl"
              onClick={(e) => e.stopPropagation()}
            >
              <h3 className="mb-4 font-display text-2xl">{editing.type === 'order' ? t.admin.updateStatus : t.admin.updatePaymentStatus}</h3>
              <label className="mb-1.5 block text-sm text-muted-foreground">{t.admin.newStatus}</label>
              <select value={editing.value} onChange={(e) => setEditing((p) => ({ ...p, value: e.target.value }))} className="sf-input mb-4">
                {(editing.type === 'order' ? ORDER_STATUSES : PAYMENT_STATUSES).map((s) => (
                  <option key={s} value={s}>{editing.type === 'order' ? t.orders.status[s] : t.orders.paymentStatus[s]}</option>
                ))}
              </select>
              {editing.type === 'order' && (
                <>
                  <label className="mb-1.5 block text-sm text-muted-foreground">{t.admin.statusNotes}</label>
                  <textarea value={editing.notes} onChange={(e) => setEditing((p) => ({ ...p, notes: e.target.value }))} className="sf-input mb-4 min-h-[80px] resize-y" />
                </>
              )}
              <div className="flex justify-end gap-3">
                <button onClick={() => setEditing(null)} className="btn-outline px-5 py-2 text-sm">{t.payment.back}</button>
                <button onClick={saveEdit} disabled={saving} className="btn-primary px-5 py-2 text-sm disabled:opacity-60">
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} {t.admin.save}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default AdminOrdersPage;
