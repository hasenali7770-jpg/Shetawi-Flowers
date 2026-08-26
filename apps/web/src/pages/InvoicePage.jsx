import React, { useEffect, useState } from 'react';
import { Helmet } from 'react-helmet';
import { useParams, Link } from 'react-router-dom';
import { Download, Printer, ArrowLeft, Loader2 } from 'lucide-react';
import { paymentApi } from '@/lib/paymentClient';
import { formatCurrency } from '@/api/EcommerceApi';
import { useLanguage } from '@/contexts/LanguageContext';

const LOGO =
  'https://horizons-cdn.hostinger.com/a2b0fdcf-8cb1-4942-bcbb-f8bb21bff15e/edeafdf37514cf8fb4f088854f008f5c.png';

const STATUS_LABELS = {
  pending: 'statusPending', processing: 'statusProcessing', paid: 'statusPaid',
  failed: 'statusFailed', cancelled: 'statusCancelled', refunded: 'statusRefunded',
  partially_refunded: 'statusPartiallyRefunded', expired: 'statusExpired',
};
const METHOD_LABELS = { cod: 'cod', qi_card: 'qiCard', paytabs: 'paytabs' };

function InvoicePage() {
  const { id } = useParams();
  const { t, lang } = useLanguage();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    paymentApi.getInvoice(id).then((d) => setOrder(d.order)).catch(() => {}).finally(() => setLoading(false));
  }, [id]);

  const currencyInfo = { code: order?.currency || 'IQD', symbol: (order?.currency || 'IQD') + ' ', decimal_digits: 0 };
  const fmt = (c) => formatCurrency(c, currencyInfo);
  const created = order?.created ? new Date(order.created).toLocaleDateString(lang) : '—';

  return (
    <div className="section-rail py-10 sm:py-16">
      <Helmet>
        <title>{t.payment.invoice} {order?.invoice_number || ''} | {t.brand}</title>
        <meta name="description" content={t.payment.invoice} />
        <html lang={lang} />
      </Helmet>

      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link to="/store" className="btn-outline"><ArrowLeft className="h-4 w-4" /> {t.payment.continueShopping}</Link>
        <div className="flex gap-2">
          <button type="button" onClick={() => window.print()} className="btn-outline"><Printer className="h-4 w-4" /> {t.payment.print}</button>
          <button type="button" onClick={() => window.print()} className="btn-primary"><Download className="h-4 w-4" /> {t.payment.downloadPdf}</button>
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-20"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
      ) : !order ? (
        <p className="text-muted-foreground">{t.payment.noOrders}</p>
      ) : (
        <div className="mx-auto max-w-3xl rounded-3xl border border-border bg-card p-8 shadow-sm sm:p-12">
          {/* Header */}
          <div className="flex flex-wrap items-start justify-between gap-6 border-b border-border pb-8">
            <div className="flex items-center gap-3">
              <img src={LOGO} alt={t.brand} className="h-14 w-14 rounded-full object-cover ring-1 ring-border" />
              <div>
                <p className="font-display text-2xl">{t.brand}</p>
                <p className="text-xs uppercase tracking-[0.25em] text-muted-foreground">{t.brandEn}</p>
              </div>
            </div>
            <div className="text-end">
              <p className="font-display text-3xl text-primary">{t.payment.invoice}</p>
              <p className="mt-1 text-sm text-muted-foreground">{t.payment.invoiceNumber}: {order.invoice_number}</p>
            </div>
          </div>

          {/* Meta */}
          <div className="grid gap-6 py-8 sm:grid-cols-2">
            <div>
              <p className="mb-2 text-xs uppercase tracking-[0.2em] text-muted-foreground">{t.payment.customer}</p>
              <p className="font-medium">{order.customer_name}</p>
              <p className="text-sm text-muted-foreground">{order.customer_phone}</p>
              {order.customer_email && <p className="text-sm text-muted-foreground">{order.customer_email}</p>}
            </div>
            <div className="sm:text-end">
              <p className="text-sm text-muted-foreground">{t.payment.orderNumber}: <span className="font-medium text-foreground">{order.order_number}</span></p>
              <p className="text-sm text-muted-foreground">{t.payment.date}: <span className="text-foreground">{created}</span></p>
              <p className="text-sm text-muted-foreground">{t.payment.transactionRef}: <span className="text-foreground">{order.transaction_reference || '—'}</span></p>
            </div>
          </div>

          {/* Items */}
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-y border-border text-start">
                <th className="py-3 text-start font-medium text-muted-foreground">{t.payment.items}</th>
                <th className="py-3 text-center font-medium text-muted-foreground">{t.payment.qty}</th>
                <th className="py-3 text-end font-medium text-muted-foreground">{t.payment.amount}</th>
              </tr>
            </thead>
            <tbody>
              {(order.items || []).map((it, i) => (
                <tr key={i} className="border-b border-border/60">
                  <td className="py-3">
                    <span className="font-medium">{it.title}</span>
                    {it.description && <span className="block text-xs text-muted-foreground">{it.description}</span>}
                  </td>
                  <td className="py-3 text-center">{it.quantity}</td>
                  <td className="py-3 text-end">{fmt(it.total_cents)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Totals */}
          <div className="mt-6 flex justify-end">
            <div className="w-full max-w-xs space-y-2 text-sm">
              <Row label={t.payment.subtotal} value={fmt(order.subtotal_cents)} />
              {order.delivery_fee_cents > 0 && <Row label={t.payment.delivery} value={fmt(order.delivery_fee_cents)} />}
              <Row label={t.payment.discount} value={fmt(order.discount_cents)} />
              <Row label={t.payment.tax} value={fmt(order.tax_cents)} />
              <div className="flex items-center justify-between border-t border-border pt-3">
                <span className="font-display text-lg">{t.payment.total}</span>
                <span className="font-display text-xl text-primary">{fmt(order.total_cents)}</span>
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="mt-10 grid gap-4 border-t border-border pt-6 text-sm sm:grid-cols-3">
            <div>
              <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">{t.payment.paymentMethod}</p>
              <p className="mt-1 font-medium">{t.payment[METHOD_LABELS[order.payment_method] || 'method']}</p>
            </div>
            <div>
              <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">{t.payment.paymentStatus}</p>
              <p className="mt-1 font-medium">{t.payment[STATUS_LABELS[order.payment_status] || 'statusPending']}</p>
            </div>
            <div>
              <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">{t.payment.addressLabel}</p>
              <p className="mt-1 font-medium">{order.delivery_address}{order.delivery_area ? `, ${order.delivery_area}` : ''}</p>
            </div>
          </div>

          <p className="mt-8 text-center text-xs text-muted-foreground">{t.footer.tagline} · {t.brandEn}</p>
        </div>
      )}
    </div>
  );
}

function Row({ label, value }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium">{value}</span>
    </div>
  );
}

export default InvoicePage;
