import React from 'react';
import { Helmet } from 'react-helmet';
import { Link } from 'react-router-dom';
import { CheckCircle2 } from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';

function SuccessPage() {
  const { t } = useLanguage();

  return (
    <>
      <Helmet>
        <title>
          {t.success.title} | Shetawi Flowers
        </title>
        <meta name="description" content={t.success.body} />
      </Helmet>
      <section className="section-rail flex min-h-[70vh] flex-col items-center justify-center py-24 text-center">
        <CheckCircle2 className="h-16 w-16 text-[hsl(var(--olive))]" strokeWidth={1.4} />
        <h1 className="mt-8 font-display text-4xl sm:text-5xl">{t.success.title}</h1>
        <p className="mt-6 max-w-md text-base leading-8 text-muted-foreground">{t.success.body}</p>
        <Link to="/store" className="btn-primary mt-10">
          {t.success.back}
        </Link>
      </section>
    </>
  );
}

export default SuccessPage;
