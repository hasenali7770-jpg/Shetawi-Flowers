import React, { useCallback, useMemo, useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Link, useNavigate } from 'react-router-dom';
import { ShoppingBag, Loader2, AlertCircle, Star } from 'lucide-react';
import { useCart } from '@/hooks/useCart';
import { useToast } from '@/hooks/use-toast';
import { useLanguage } from '@/contexts/LanguageContext';
import { getProducts, getProductQuantities } from '@/api/EcommerceApi';
import { useInventory } from '@/hooks/useInventory';
import StockBadge from '@/components/StockBadge';

const placeholderImage =
  'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNDAwIiBoZWlnaHQ9IjMwMCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj4KICA8cmVjdCB3aWR0aD0iMTAwJSIgaGVpZ2h0PSIxMDAlIiBmaWxsPSIjZTVlOWRmIi8+Cjwvc3ZnPgo=';

function ratingFor(id) {
  let h = 0;
  const s = String(id || '');
  for (let i = 0; i < s.length; i += 1) h = (h * 31 + s.charCodeAt(i)) % 1000;
  return (4 + (h % 11) / 10).toFixed(1);
}

function centsOf(variant) {
  if (!variant) return 0;
  return variant.sale_price_in_cents || variant.price_in_cents || 0;
}

const ProductCard = ({ product, index, showRating }) => {
  const { addToCart } = useCart();
  const { toast } = useToast();
  const navigate = useNavigate();
  const { t } = useLanguage();
  const { variantStock, maxAddable, refresh: refreshInventory } = useInventory();

  const displayVariant = useMemo(() => product.variants?.[0], [product]);
  // Local (PocketBase) stock is authoritative; untracked products return null
  // and behave exactly as they did before inventory existed.
  const stock = variantStock(displayVariant?.id);
  const soldOut =
    !!stock && stock.track_inventory && (!stock.is_active || (stock.available ?? 0) <= 0);
  const hasSale = Boolean(displayVariant?.sale_price_in_cents);
  const displayPrice = hasSale
    ? displayVariant.sale_price_formatted
    : displayVariant?.price_formatted;
  const originalPrice = hasSale ? displayVariant.price_formatted : null;
  const rating = ratingFor(product.id);

  const handleAddToCart = useCallback(
    async (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (!product.variants?.length) return;
      if (product.variants.length > 1) {
        navigate(`/product/${product.id}`);
        return;
      }
      const defaultVariant = product.variants[0];
      try {
        const cap = maxAddable(defaultVariant.id);
        if (cap <= 0) {
          throw new Error(t.inventory.soldOut);
        }
        await addToCart(
          product,
          defaultVariant,
          1,
          Number.isFinite(cap) ? cap : defaultVariant.inventory_quantity,
        );
        refreshInventory();
        toast({
          title: t.product.added,
          description: `${product.title} ${t.product.addedDesc}`,
        });
      } catch (error) {
        toast({
          variant: 'destructive',
          title: t.product.fail,
          description: error.message,
        });
      }
    },
    [product, addToCart, toast, navigate, t, maxAddable, refreshInventory],
  );

  return (
    <motion.article
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-40px' }}
      transition={{ duration: 0.45, delay: (index % 4) * 0.05, ease: 'easeOut' }}
      className="group"
    >
      <Link to={`/product/${product.id}`} className="block">
        <div className="relative overflow-hidden rounded-2xl bg-muted ring-1 ring-border/60">
          <img
            src={product.media?.[0]?.url || product.image || placeholderImage}
            alt={product.title}
            loading="lazy"
            decoding="async"
            className="aspect-[4/5] h-auto w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.05]"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/25 via-transparent to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
          <div className="absolute bottom-3 start-3">
            <StockBadge stock={stock} />
          </div>
          {product.ribbon_text && (
            <span className="absolute top-3 start-3 rounded-full bg-background/95 px-3 py-1 text-[11px] font-medium tracking-wide text-primary shadow-sm">
              {product.ribbon_text}
            </span>
          )}
        </div>
        <div className="flex items-start justify-between gap-3 pt-4">
          <div className="min-w-0">
            <h3 className="truncate font-display text-xl tracking-wide">{product.title}</h3>
            {showRating && (
              <div className="mt-1.5 flex items-center gap-1 text-xs text-muted-foreground">
                <Star className="h-3.5 w-3.5 fill-[hsl(var(--gold))] text-[hsl(var(--gold))]" strokeWidth={0} />
                <span>{rating}</span>
              </div>
            )}
            <p className="mt-1 line-clamp-2 text-sm leading-6 text-muted-foreground">
              {product.subtitle || product.description?.replace(/<[^>]+>/g, '').slice(0, 90)}
            </p>
          </div>
          <div className="shrink-0 text-end">
            {originalPrice && (
              <div className="text-xs text-muted-foreground line-through">{originalPrice}</div>
            )}
            <div className="text-sm font-semibold text-primary">{displayPrice}</div>
          </div>
        </div>
      </Link>
      <button
        type="button"
        onClick={handleAddToCart}
        disabled={soldOut}
        className={`mt-4 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full border text-sm font-medium transition-all duration-200 active:scale-[0.98] ${
          soldOut
            ? 'cursor-not-allowed border-border bg-muted text-muted-foreground'
            : 'border-primary/25 bg-transparent text-primary hover:bg-primary hover:text-primary-foreground'
        }`}
      >
        <ShoppingBag className="h-4 w-4" strokeWidth={1.8} />
        {soldOut
          ? t.inventory.soldOut
          : product.variants?.length > 1
            ? t.product.chooseSize
            : t.product.addToCart}
      </button>
    </motion.article>
  );
};

const ProductsList = ({
  limit,
  sort = 'newest',
  query = '',
  filters = {},
  showRating = true,
  onMeta,
}) => {
  const { t } = useLanguage();
  const { variantStock: stockLookup } = useInventory();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      try {
        setLoading(true);
        setError(null);
        const productsResponse = await getProducts();
        if (cancelled) return;
        if (!productsResponse.products?.length) {
          setProducts([]);
          return;
        }
        const productIds = productsResponse.products.map((p) => p.id);
        let quantitiesResponse = { variants: [] };
        try {
          quantitiesResponse = await getProductQuantities({
            fields: 'inventory_quantity',
            product_ids: productIds,
          });
        } catch {
          /* inventory optional */
        }
        const variantQuantityMap = new Map();
        (quantitiesResponse.variants || []).forEach((variant) => {
          variantQuantityMap.set(variant.id, variant.inventory_quantity);
        });
        const merged = productsResponse.products.map((product) => ({
          ...product,
          variants: (product.variants || []).map((variant) => ({
            ...variant,
            inventory_quantity:
              variantQuantityMap.get(variant.id) ?? variant.inventory_quantity,
          })),
        }));
        if (!cancelled) setProducts(merged);
      } catch (err) {
        if (!cancelled) setError(err.message || t.store.error);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    run();
    return () => {
      cancelled = true;
    };
  }, [t.store.error]);

  const filtered = useMemo(() => {
    let list = [...products];
    const q = (query || '').trim().toLowerCase();
    if (q) {
      list = list.filter((p) => {
        const blob = [
          p.title,
          p.subtitle,
          p.description,
          ...(p.categories || []).map((c) => c.name || c),
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
          .replace(/<[^>]+>/g, '');
        return blob.includes(q);
      });
    }

    if (filters.color && filters.color !== 'all') {
      const c = filters.color.toLowerCase();
      list = list.filter((p) =>
        `${p.title} ${p.subtitle} ${p.description}`.toLowerCase().includes(c),
      );
    }
    if (filters.occasion && filters.occasion !== 'all') {
      const o = filters.occasion.toLowerCase();
      list = list.filter((p) =>
        `${p.title} ${p.subtitle} ${p.description}`.toLowerCase().includes(o),
      );
    }
    if (filters.flowerType && filters.flowerType !== 'all') {
      const f = filters.flowerType.toLowerCase();
      list = list.filter((p) =>
        `${p.title} ${p.subtitle} ${p.description}`.toLowerCase().includes(f),
      );
    }
    if (filters.availability === 'in_stock') {
      list = list.filter((p) =>
        (p.variants || []).some((v) => {
          const local = stockLookup(v.id);
          if (local && local.track_inventory) {
            return local.is_active && (local.available ?? 0) > 0;
          }
          return !v.manage_inventory || (v.inventory_quantity ?? 0) > 0;
        }),
      );
    }
    if (filters.minPrice != null || filters.maxPrice != null) {
      list = list.filter((p) => {
        const c = centsOf(p.variants?.[0]);
        if (filters.minPrice != null && c < filters.minPrice) return false;
        if (filters.maxPrice != null && c > filters.maxPrice) return false;
        return true;
      });
    }
    if (filters.roses && filters.roses !== 'all') {
      const n = filters.roses;
      list = list.filter((p) => `${p.title} ${p.subtitle}`.includes(n));
    }

    const mode = filters.sort || sort;
    list.sort((a, b) => {
      const ca = centsOf(a.variants?.[0]);
      const cb = centsOf(b.variants?.[0]);
      if (mode === 'price_asc') return ca - cb;
      if (mode === 'price_desc') return cb - ca;
      if (mode === 'best') return ratingFor(b.id) - ratingFor(a.id);
      return String(b.id).localeCompare(String(a.id));
    });

    return list;
  }, [products, query, filters, sort, stockLookup]);

  useEffect(() => {
    onMeta?.({ total: filtered.length, loading });
  }, [filtered.length, loading, onMeta]);

  if (loading) {
    return (
      <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: limit || 6 }).map((_, i) => (
          <div key={i} className="animate-pulse">
            <div className="aspect-[4/5] w-full rounded-2xl bg-muted" />
            <div className="mt-4 h-4 w-2/3 rounded bg-muted" />
            <div className="mt-2 h-3 w-1/3 rounded bg-muted" />
          </div>
        ))}
        <span className="sr-only">
          <Loader2 className="animate-spin" /> {t.store.loading}
        </span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-2xl border border-destructive/30 bg-destructive/5 p-10 text-center">
        <AlertCircle className="h-8 w-8 text-destructive" strokeWidth={1.6} />
        <p className="text-sm text-destructive">
          {t.store.error}: {error}
        </p>
      </div>
    );
  }

  if (filtered.length === 0) {
    return (
      <div className="rounded-2xl border border-border bg-card p-12 text-center text-muted-foreground">
        {t.store.noResults}
      </div>
    );
  }

  const visible = limit ? filtered.slice(0, limit) : filtered;

  return (
    <div className="grid grid-cols-1 gap-x-7 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
      {visible.map((product, index) => (
        <ProductCard key={product.id} product={product} index={index} showRating={showRating} />
      ))}
    </div>
  );
};

export default ProductsList;
