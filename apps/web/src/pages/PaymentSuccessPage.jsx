import React, { useEffect, useState } from 'react';
import { Helmet } from 'react-helmet';
import { useSearchParams, Link } from 'react-router-dom';
import { CheckCircle2, Truck, FileText, ShoppingBag, Loader2, MapPin, Calendar } from 'lucide-react';
import { paymentApi } from '@/lib/paymentClient';
import { formatCurrency } from '@/api/EcommerceApi';
import { useLanguage } from '@/contexts/LanguageContext';
import Reveal from '@/components/Reveal';

const STATUS_LABELS = {
  pending: 'statusPending', processing: 'statusProcessing', paid: 'statusPaid',
  failed: 'statusFailed', cancelled: 'statusCancelled', refunded: 'statusRefunded',
  partially_refunded: 'statusPartiallyRefunded', expired: 'statusExpired',
};

const METHOD_LABELS = { cod: 'cod', qi_card: 'qiCard', paytabs: 'paytabs' };

function PaymentSuccessPage() {
  const { t, lang } = useLanguage();
  const [params] = useSearchParams();
  const orderId = params.get('order');
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!orderId) { setLoading(false); return; }
    paymentApi.getOrder(orderId).then((d) => setOrder(d.order)).catch(() => {}).finally(() => setLoading(false));
  }, [orderId]);

  const currencyInfo = { code: order?.currency || 'IQD', symbol: (order?.currency || 'IQD') + ' ', decimal_digits: 0 };
  const fmt = (c) => formatCurrency(c, currencyInfo);

  return (
    <div className="section-rail flex min-h-[80dvh] flex-col items-center justify-center py-16 text-center">
      <Helmet>
        <title>{t.payment.orderPlaced} | {t.brand}</title>
        <meta name="description" content={t.payment.orderPlaced} />
        <html lang={lang} />
      </Helmet>

      {loading ? (
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      ) : !order ? (
        <p className="text-muted-foreground">{t.payment.noOrders}</p>
      ) : (
        <Reveal className="w-full max-w-xl">
          <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-[hsl(var(--olive))/0.15]">
            <CheckCircle2 className="h-12 w-12 text-[hsl(var(--olive))]" strokeWidth={1.4} />
          </div>
          <h1 className="mt-6 font-display text-4xl sm:text-5xl">{t.payment.orderPlaced}</h1>
          <p className="mt-3 text-muted-foreground">{t.success.body}</p>

          <div className="mt-8 rounded-3xl border border-border bg-card p-6 text-start">
            <div className="flex items-center justify-between border-b border-border pb-4">
              <span className="text-sm text-muted-foreground">{t.payment.orderNumber}</span>
              <span className="font-display text-lg text-primary">{order.order_number}</span>
            </div>
            <dl className="mt-4 space-y-3 text-sm">
              <Line label={t.payment.customer} value={order.customer_name} />
              <Line label={t.payment.amount} value={fmt(order.total_cents)} />
              <Line label={t.payment.paymentMethod} value={t.payment[METHOD_LABELS[order.payment_method] || 'method']} />
              <Line label={t.payment.paymentStatus} value={t.payment[STATUS_LABELS[order.payment_status] || 'statusPending']} />
              {order.delivery_date && <Line label={t.payment.deliveryDateLabel} value={order.delivery_date} icon={<Calendar className="h-4 w-4" />} />}
              <Line label={t.payment.addressLabel} value={`${order.delivery_address}${order.delivery_area ? ` — ${order.delivery_area}` : ''}`} icon={<MapPin className="h-4 w-4" />} />
            </dl>

            <div className="mt-5 space-y-2 border-t border-border pt-4">
              <p className="mb-2 text-xs uppercase tracking-[0.2em] text-muted-foreground">{t.payment.items}</p>
              {(order.items || []).map((it, i) => (
                <div key={i} className="flex items-center justify-between text-sm">
                  <span className="flex-grow truncate">{it.title} × {it.quantity}</span>
                  <span className="font-medium">{fmt(it.total_cents)}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link to={`/orders/${order.id}`} className="btn-outline"><Truck className="h-4 w-4" /> {t.payment.trackOrder}</Link>
            <Link to={`/invoice/${order.id}`} className="btn-outline"><FileText className="h-4 w-4" /> {t.payment.viewInvoice}</Link>
            <Link to="/store" className="btn-primary"><ShoppingBag className="h-4 w-4" /> {t.payment.continueShopping}</Link>
          </div>
        </Reveal>
      )}
    </div>
  );
}

function Line({ label, value, icon }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="flex items-center gap-1.5 text-muted-foreground">{icon}{label}</dt>
      <dd className="text-end font-medium">{value}</dd>
    </div>
  );
}

export default PaymentSuccessPage;
