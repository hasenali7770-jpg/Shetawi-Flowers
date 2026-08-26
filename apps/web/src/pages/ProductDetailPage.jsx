import React, { useState, useEffect, useCallback } from 'react';
import { Helmet } from 'react-helmet';
import { useParams, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { getProduct, getProductQuantities } from '@/api/EcommerceApi';
import { useCart } from '@/hooks/useCart';
import { useToast } from '@/hooks/use-toast';
import {
  ShoppingBag,
  Loader2,
  ArrowRight,
  CheckCircle,
  Minus,
  Plus,
  XCircle,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';
import { useInventory } from '@/hooks/useInventory';
import StockBadge from '@/components/StockBadge';

const placeholderImage =
  "data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNDAwIiBoZWlnaHQ9IjMwMCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj4KICA8cmVjdCB3aWR0aD0iMTAwJSIgaGVpZ2h0PSIxMDAlIiBmaWxsPSIjZjNlN2U5Ii8+Cjwvc3ZnPgo=";

function ProductDetailPage() {
  const { id } = useParams();
  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedVariant, setSelectedVariant] = useState(null);
  const [quantity, setQuantity] = useState(1);
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const { addToCart } = useCart();
  const { toast } = useToast();
  const { t } = useLanguage();
  const { variantStock, maxAddable, refresh: refreshInventory } = useInventory();

  // Local stock (PocketBase) wins over the catalogue's own count; a product
  // with no local record stays unlimited, exactly as before.
  const localStock = variantStock(selectedVariant?.id);
  const localCap = maxAddable(selectedVariant?.id);

  const handleAddToCart = useCallback(async () => {
    if (product && selectedVariant) {
      try {
        if (localCap <= 0) throw new Error(t.inventory.soldOut);
        if (quantity > localCap) {
          throw new Error(t.inventory.maxAvailable.replace('{n}', localCap));
        }
        await addToCart(
          product,
          selectedVariant,
          quantity,
          Number.isFinite(localCap) ? localCap : selectedVariant.inventory_quantity,
        );
        refreshInventory();
        toast({
          title: t.product.added,
          description: `${quantity} × ${product.title}`,
        });
      } catch (err) {
        toast({ variant: 'destructive', title: t.product.fail, description: err.message });
      }
    }
  }, [product, selectedVariant, quantity, addToCart, toast, t, localCap, refreshInventory]);

  const handleQuantityChange = useCallback((amount) => {
    setQuantity((prev) => {
      const next = Math.max(1, prev + amount);
      return Number.isFinite(localCap) ? Math.min(next, Math.max(1, localCap)) : next;
    });
  }, [localCap]);

  const images = product?.images?.length ? product.images : [];
  const hasMultipleImages = images.length > 1;

  const handlePrevImage = useCallback(() => {
    setCurrentImageIndex((prev) => (prev === 0 ? images.length - 1 : prev - 1));
  }, [images.length]);

  const handleNextImage = useCallback(() => {
    setCurrentImageIndex((prev) => (prev === images.length - 1 ? 0 : prev + 1));
  }, [images.length]);

  const handleVariantSelect = useCallback(
    (variant) => {
      setSelectedVariant(variant);
      if (variant.image_url && images.length > 0) {
        const imageIndex = images.findIndex((image) => image.url === variant.image_url);
        if (imageIndex !== -1) setCurrentImageIndex(imageIndex);
      }
    },
    [images],
  );

  useEffect(() => {
    const fetchProductData = async () => {
      try {
        setLoading(true);
        setError(null);
        const fetchedProduct = await getProduct(id);

        const quantitiesResponse = await getProductQuantities({
          fields: 'inventory_quantity',
          product_ids: [fetchedProduct.id],
        });

        const variantQuantityMap = new Map();
        quantitiesResponse.variants.forEach((variant) => {
          variantQuantityMap.set(variant.id, variant.inventory_quantity);
        });

        const productWithQuantities = {
          ...fetchedProduct,
          variants: fetchedProduct.variants.map((variant) => ({
            ...variant,
            inventory_quantity:
              variantQuantityMap.get(variant.id) ?? variant.inventory_quantity,
          })),
        };

        setProduct(productWithQuantities);
        if (productWithQuantities.variants?.length > 0) {
          setSelectedVariant(productWithQuantities.variants[0]);
        }
      } catch (err) {
        setError(err.message || 'تعذّر تحميل المنتج');
      } finally {
        setLoading(false);
      }
    };

    fetchProductData();
  }, [id]);

  if (loading) {
    return (
      <div className="flex h-[70vh] items-center justify-center">
        <Loader2 className="h-10 w-10 animate-spin text-primary" />
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="mx-auto w-full max-w-[56rem] px-5 py-24 text-center sm:px-8">
        <XCircle className="mx-auto h-12 w-12 text-destructive" strokeWidth={1.4} />
        <p className="mt-6 text-muted-foreground">حدث خطأ أثناء تحميل المنتج: {error}</p>
        <Link to="/store" className="mt-8 inline-flex text-primary hover:underline">
          العودة إلى المتجر
        </Link>
      </div>
    );
  }

  const price = selectedVariant?.sale_price_formatted || selectedVariant?.price_formatted;
  const originalPrice = selectedVariant?.sale_price_in_cents
    ? selectedVariant.price_formatted
    : null;
  const tracksLocally = !!localStock && localStock.track_inventory;
  const availableStock = tracksLocally
    ? (localStock.available ?? 0)
    : (selectedVariant?.inventory_quantity ?? 0);
  const isStockManaged = tracksLocally || (selectedVariant?.manage_inventory ?? false);
  const soldOut = tracksLocally && (!localStock.is_active || availableStock <= 0);
  const canAddToCart = !isStockManaged || (!soldOut && quantity <= availableStock);
  const perOrderCap = localStock?.max_per_order || 0;
  const currentImage = images[currentImageIndex];

  return (
    <>
      <Helmet>
        <title>{`${product.title} | متجر ورد`}</title>
        <meta
          name="description"
          content={
            (product.subtitle || product.description || product.title)
              .replace(/<[^>]*>/g, '')
              .substring(0, 155)
          }
        />
      </Helmet>

      <div className="mx-auto w-full max-w-[72rem] px-5 py-14 sm:px-8">
        <Link
          to="/store"
          className="mb-8 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-primary"
        >
          <ArrowRight className="h-4 w-4" strokeWidth={1.8} />
          العودة إلى المتجر
        </Link>

        <div className="grid gap-12 md:grid-cols-2">
          <motion.div
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5 }}
          >
            <div className="relative h-[26rem] overflow-hidden rounded-[2rem] bg-muted md:h-[34rem]">
              <img
                src={currentImage?.url || product.image || placeholderImage}
                alt={product.title}
                className="h-full w-full object-cover"
              />
              {hasMultipleImages && (
                <>
                  <button
                    onClick={handlePrevImage}
                    aria-label="الصورة السابقة"
                    className="absolute start-3 top-1/2 -translate-y-1/2 rounded-full bg-background/80 p-2"
                  >
                    <ChevronRight className="h-5 w-5" />
                  </button>
                  <button
                    onClick={handleNextImage}
                    aria-label="الصورة التالية"
                    className="absolute end-3 top-1/2 -translate-y-1/2 rounded-full bg-background/80 p-2"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                </>
              )}
            </div>
            {hasMultipleImages && (
              <div className="mt-4 flex gap-3 overflow-x-auto">
                {images.map((image, index) => (
                  <button
                    key={index}
                    onClick={() => setCurrentImageIndex(index)}
                    aria-label={`صورة ${index + 1}`}
                    className={`h-16 w-16 shrink-0 overflow-hidden rounded-xl border-2 ${
                      index === currentImageIndex ? 'border-primary' : 'border-transparent'
                    }`}
                  >
                    <img
                      src={image.url || placeholderImage}
                      alt=""
                      className="h-full w-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.15 }}
            className="flex flex-col"
          >
            <h1 className="font-display text-4xl leading-snug sm:text-5xl">{product.title}</h1>
            {product.subtitle && (
              <p className="mt-3 text-muted-foreground">{product.subtitle}</p>
            )}

            <div className="mt-6 flex items-baseline gap-3">
              <span className="text-3xl font-semibold text-primary">{price}</span>
              {originalPrice && (
                <span className="text-lg text-muted-foreground line-through">{originalPrice}</span>
              )}
            </div>

            {product.description && (
              <div
                className="mt-6 text-sm leading-8 text-muted-foreground [&_a]:text-primary"
                dangerouslySetInnerHTML={{ __html: product.description }}
              />
            )}

            {product.additional_info?.length > 0 && (
              <div className="mt-8 space-y-5">
                {[...product.additional_info]
                  .sort((a, b) => a.order - b.order)
                  .map((info) => (
                    <div key={info.id} className="border-s-2 border-primary/40 ps-4">
                      <h2 className="text-sm font-semibold">{info.title}</h2>
                      <div
                        className="mt-1 text-sm leading-7 text-muted-foreground"
                        dangerouslySetInnerHTML={{ __html: info.description }}
                      />
                    </div>
                  ))}
              </div>
            )}

            {product.variants.length > 1 && (
              <div className="mt-8">
                <h2 className="text-sm font-semibold">الخيارات</h2>
                <div className="mt-3 flex flex-wrap gap-2">
                  {product.variants.map((variant) => (
                    <button
                      key={variant.id}
                      type="button"
                      onClick={() => handleVariantSelect(variant)}
                      className={`min-h-[44px] rounded-full border px-5 text-sm transition-colors ${
                        selectedVariant?.id === variant.id
                          ? 'border-primary bg-primary text-primary-foreground'
                          : 'border-border hover:bg-secondary'
                      }`}
                    >
                      {variant.title}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="mt-10 flex items-center gap-4">
              <div className="flex items-center rounded-full border border-border">
                <button
                  type="button"
                  onClick={() => handleQuantityChange(-1)}
                  aria-label="إنقاص الكمية"
                  className="p-3 text-muted-foreground"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span className="w-10 text-center font-medium">{quantity}</span>
                <button
                  type="button"
                  onClick={() => handleQuantityChange(1)}
                  aria-label="زيادة الكمية"
                  className="p-3 text-muted-foreground"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>

              <button
                type="button"
                onClick={handleAddToCart}
                disabled={!canAddToCart || !product.purchasable}
                className="flex min-h-[52px] flex-grow items-center justify-center gap-2 rounded-full bg-primary text-base font-medium text-primary-foreground transition-transform active:scale-[0.99] disabled:opacity-50"
              >
                <ShoppingBag className="h-5 w-5" strokeWidth={1.8} />
                {soldOut ? t.inventory.soldOut : t.product.addToCart}
              </button>
            </div>

            {tracksLocally && (
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <StockBadge stock={localStock} size="lg" />
                {perOrderCap > 0 && (
                  <span className="text-xs text-muted-foreground">
                    {t.inventory.maxPerCustomer.replace('{n}', perOrderCap)}
                  </span>
                )}
              </div>
            )}
            {!tracksLocally && isStockManaged && canAddToCart && product.purchasable && (
              <p className="mt-4 flex items-center gap-2 text-sm text-accent">
                <CheckCircle size={16} /> {t.inventory.inStock}: {availableStock}
              </p>
            )}
            {!tracksLocally && isStockManaged && !canAddToCart && product.purchasable && (
              <p className="mt-4 flex items-center gap-2 text-sm text-destructive">
                <XCircle size={16} /> {t.inventory.maxAvailable.replace('{n}', availableStock)}
              </p>
            )}
            {!product.purchasable && (
              <p className="mt-4 flex items-center gap-2 text-sm text-destructive">
                <XCircle size={16} /> غير متاح حاليًا
              </p>
            )}
          </motion.div>
        </div>
      </div>
    </>
  );
}

export default ProductDetailPage;
