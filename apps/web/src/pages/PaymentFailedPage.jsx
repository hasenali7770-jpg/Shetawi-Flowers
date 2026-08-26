import React, { useEffect, useState } from 'react';
import { Helmet } from 'react-helmet';
import { useSearchParams, Link } from 'react-router-dom';
import { XCircle, RefreshCw, CreditCard, MessageCircle, Loader2 } from 'lucide-react';
import { paymentApi } from '@/lib/paymentClient';
import { useLanguage } from '@/contexts/LanguageContext';
import { useToast } from '@/hooks/use-toast';
import Reveal from '@/components/Reveal';

function PaymentFailedPage() {
  const { t, lang } = useLanguage();
  const [params] = useSearchParams();
  const orderId = params.get('order');
  const { toast } = useToast();
  const [order, setOrder] = useState(null);
  const [retrying, setRetrying] = useState(false);

  useEffect(() => {
    if (!orderId) return;
    paymentApi.getOrder(orderId).then((d) => setOrder(d.order)).catch(() => {});
  }, [orderId]);

  const tryAgain = async () => {
    if (!order || retrying) return;
    setRetrying(true);
    try {
      const key = (typeof crypto !== 'undefined' && crypto.randomUUID) ? crypto.randomUUID() : `key-${Date.now()}`;
      const result = await paymentApi.retry({
        orderId: order.id,
        paymentMethod: order.payment_method,
        idempotencyKey: key,
      });
      if (result.redirectUrl) {
        window.location.href = result.redirectUrl;
        return;
      }
      window.location.href = `/payment/success?order=${result.order.id}`;
    } catch (err) {
      setRetrying(false);
      toast({ title: t.payment.paymentFailed, description: err.message, variant: 'destructive' });
    }
  };

  return (
    <div className="section-rail flex min-h-[80dvh] flex-col items-center justify-center py-16 text-center">
      <Helmet>
        <title>{t.payment.paymentFailed} | {t.brand}</title>
        <meta name="description" content={t.payment.paymentFailed} />
        <html lang={lang} />
      </Helmet>

      <Reveal className="w-full max-w-xl">
        <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-destructive/10">
          <XCircle className="h-12 w-12 text-destructive" strokeWidth={1.4} />
        </div>
        <h1 className="mt-6 font-display text-4xl sm:text-5xl">{t.payment.paymentFailed}</h1>
        <p className="mt-3 text-muted-foreground">{t.payment.paymentFailedDesc}</p>

        {order && (
          <p className="mt-4 text-sm text-muted-foreground">
            {t.payment.orderNumber}: <span className="font-medium text-foreground">{order.order_number}</span>
          </p>
        )}

        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <button type="button" onClick={tryAgain} disabled={retrying || !order} className="btn-primary disabled:opacity-60">
            {retrying ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
            {t.payment.tryAgain}
          </button>
          <Link to={order ? `/checkout` : '/store'} className="btn-outline"><CreditCard className="h-4 w-4" /> {t.payment.changeMethod}</Link>
          <a href="tel:+9647700000000" className="btn-outline"><MessageCircle className="h-4 w-4" /> {t.payment.contactSupport}</a>
        </div>
      </Reveal>
    </div>
  );
}

export default PaymentFailedPage;
