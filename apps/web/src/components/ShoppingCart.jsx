import React, { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { ShoppingBag, X } from 'lucide-react';
import { useCart } from '@/hooks/useCart';
import { useToast } from '@/hooks/use-toast';
import { useLanguage } from '@/contexts/LanguageContext';
import { useInventory } from '@/hooks/useInventory';
import StockBadge from '@/components/StockBadge';

const ShoppingCart = ({ isCartOpen, setIsCartOpen }) => {
  const { toast } = useToast();
  const { t, isRtl } = useLanguage();
  const { cartItems, removeFromCart, updateQuantity, getCartTotal } = useCart();
  const { variantStock, maxAddable } = useInventory();
  const navigate = useNavigate();

  // A custom bouquet is never limited by a single variant's stock — its
  // components are checked server-side at checkout.
  const capFor = (item) => (item.custom ? Infinity : maxAddable(item.variant?.id));
  const overStock = cartItems.some((item) => item.quantity > capFor(item));

  const handleCheckout = useCallback(() => {
    if (cartItems.length === 0) {
      toast({
        title: t.cart.empty,
        description: t.cart.emptyHint,
        variant: 'destructive',
      });
      return;
    }
    setIsCartOpen(false);
    navigate('/checkout');
  }, [cartItems, navigate, setIsCartOpen, toast, t]);

  const slide = isRtl ? '100%' : '-100%';

  return (
    <AnimatePresence>
      {isCartOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 bg-foreground/50 backdrop-blur-sm"
          onClick={() => setIsCartOpen(false)}
        >
          <motion.aside
            initial={{ x: slide }}
            animate={{ x: 0 }}
            exit={{ x: slide }}
            transition={{ type: 'spring', stiffness: 320, damping: 34 }}
            className="absolute inset-y-0 end-0 flex h-full w-full max-w-md flex-col bg-background shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-border px-6 py-5">
              <h2 className="font-display text-2xl">{t.cart.title}</h2>
              <button
                type="button"
                onClick={() => setIsCartOpen(false)}
                className="rounded-full p-2 text-muted-foreground transition-colors hover:bg-secondary"
                aria-label={t.cart.close}
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-grow space-y-4 overflow-y-auto p-6">
              {cartItems.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center text-center text-muted-foreground">
                  <ShoppingBag size={44} strokeWidth={1.2} className="mb-4" />
                  <p>{t.cart.empty}</p>
                  <p className="mt-2 text-sm">{t.cart.emptyHint}</p>
                </div>
              ) : (
                cartItems.map((item) => {
                  const stock = item.custom ? null : variantStock(item.variant?.id);
                  const cap = capFor(item);
                  const exceeds = item.quantity > cap;
                  return (
                  <div
                    key={item.lineId}
                    className={`flex items-center gap-4 rounded-2xl border bg-card p-3 ${exceeds ? 'border-destructive/50' : 'border-border'}`}
                  >
                    <img
                      src={item.custom?.image || item.product.media?.[0]?.url || item.product.image}
                      alt={item.custom?.title || item.product.title}
                      className="h-20 w-20 rounded-xl object-cover"
                      loading="lazy"
                    />
                    <div className="min-w-0 flex-grow">
                      <h3 className="truncate font-medium">{item.custom?.title || item.product.title}</h3>
                      <p className="text-xs text-muted-foreground">{item.custom?.description || item.variant.title}</p>
                      <p className="mt-1 text-sm font-semibold text-primary">
                        {item.custom?.priceFormatted || item.variant.sale_price_formatted || item.variant.price_formatted}
                      </p>
                      {stock && <StockBadge stock={stock} className="mt-2" />}
                      {exceeds && (
                        <p className="mt-1 text-xs text-destructive">
                          {cap > 0
                            ? t.inventory.maxAvailable.replace('{n}', cap)
                            : t.inventory.soldOut}
                        </p>
                      )}
                    </div>
                    <div className="flex flex-col items-end gap-2">
                      <div className="flex items-center rounded-full border border-border">
                        <button
                          type="button"
                          className="min-h-[40px] min-w-[40px] text-muted-foreground"
                          onClick={() =>
                            updateQuantity(item.lineId, Math.max(1, item.quantity - 1))
                          }
                          aria-label="-"
                        >
                          −
                        </button>
                        <span className="min-w-6 text-center text-sm">{item.quantity}</span>
                        <button
                          type="button"
                          className="min-h-[40px] min-w-[40px] text-muted-foreground disabled:opacity-40"
                          onClick={() => updateQuantity(item.lineId, item.quantity + 1)}
                          disabled={item.quantity >= cap}
                          aria-label="+"
                        >
                          +
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeFromCart(item.lineId)}
                        className="text-xs text-destructive hover:underline"
                      >
                        {t.cart.remove}
                      </button>
                    </div>
                  </div>
                  );
                })
              )}
            </div>

            {cartItems.length > 0 && (
              <div className="border-t border-border p-6">
                <div className="mb-4 flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">{t.cart.total}</span>
                  <span className="text-xl font-semibold">{getCartTotal()}</span>
                </div>
                {overStock && (
                  <p className="mb-3 rounded-xl border border-destructive/40 bg-destructive/5 px-3 py-2 text-xs text-destructive">
                    {t.inventory.notEnoughDesc}
                  </p>
                )}
                <button
                  type="button"
                  onClick={handleCheckout}
                  disabled={overStock}
                  className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-full bg-primary text-base font-medium text-primary-foreground transition-transform active:scale-[0.99] disabled:opacity-50"
                >
                  {t.cart.checkout}
                </button>
              </div>
            )}
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default ShoppingCart;
