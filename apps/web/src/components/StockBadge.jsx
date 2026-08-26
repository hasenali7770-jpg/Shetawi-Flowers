import React from 'react';
import { Check, AlertTriangle, XCircle, Sparkles } from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';

// Luxury stock indicator: "In Stock" / "Only 3 left" / "Last Bouquet
// Available" / "Sold Out". Renders nothing for products that are not
// stock-tracked, so untracked catalogue items look exactly as they did before.
const StockBadge = ({ stock, className = '', size = 'sm' }) => {
  const { t } = useLanguage();
  const i18n = t.inventory;

  if (!stock || !stock.track_inventory) return null;

  const available = stock.available ?? 0;
  const soldOut = !stock.is_active || available <= 0;
  const last = !soldOut && available === 1;
  const low = !soldOut && !last && stock.state === 'low_stock';

  const base =
    size === 'lg'
      ? 'gap-2 rounded-full px-4 py-2 text-sm'
      : 'gap-1.5 rounded-full px-2.5 py-1 text-[11px]';

  if (soldOut) {
    return (
      <span
        className={`inline-flex items-center font-medium tracking-wide bg-muted text-muted-foreground ring-1 ring-border ${base} ${className}`}
      >
        <XCircle className="h-3.5 w-3.5" strokeWidth={1.9} />
        {i18n.soldOut}
      </span>
    );
  }

  if (last) {
    return (
      <span
        className={`inline-flex items-center font-medium tracking-wide bg-primary/10 text-primary ring-1 ring-primary/30 ${base} ${className}`}
      >
        <Sparkles className="h-3.5 w-3.5" strokeWidth={1.9} />
        {i18n.lastOne}
      </span>
    );
  }

  if (low) {
    return (
      <span
        className={`inline-flex items-center font-medium tracking-wide bg-[hsl(var(--gold))]/15 text-[hsl(var(--gold-ink,var(--foreground)))] ring-1 ring-[hsl(var(--gold))]/40 ${base} ${className}`}
      >
        <AlertTriangle className="h-3.5 w-3.5" strokeWidth={1.9} />
        {i18n.onlyLeft.replace('{n}', available)}
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center font-medium tracking-wide bg-secondary text-secondary-foreground ring-1 ring-border ${base} ${className}`}
    >
      <Check className="h-3.5 w-3.5" strokeWidth={1.9} />
      {i18n.inStock}
    </span>
  );
};

export default StockBadge;
