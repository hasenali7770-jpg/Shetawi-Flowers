import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { formatCurrency } from '@/api/EcommerceApi';

const CartContext = createContext();

const CART_STORAGE_KEY = 'e-commerce-cart';

// Backfill a stable lineId on legacy cart items so custom + standard items
// share one addressing scheme (lineId). Standard items key by variant.id so
// identical variants still merge; custom bouquets get a unique lineId.
const withLineId = (item) =>
  item && item.lineId ? item : { ...item, lineId: item?.variant?.id };

export const useCart = () => useContext(CartContext);

export const CartProvider = ({ children }) => {
  const [cartItems, setCartItems] = useState(() => {
    try {
      const storedCart = localStorage.getItem(CART_STORAGE_KEY);

      return storedCart ? JSON.parse(storedCart).map(withLineId) : [];
    } catch (error) {
      return [];
    }
  });

  useEffect(() => {
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cartItems));
  }, [cartItems]);

  const addToCart = useCallback((product, variant, quantity, availableQuantity, custom) => {
    return new Promise((resolve, reject) => {
      // Custom bouquet designs are never merged — each is its own line.
      if (!custom && variant.manage_inventory) {
        const existingItem = cartItems.find(item => item.variant.id === variant.id);
        const currentCartQuantity = existingItem ? existingItem.quantity : 0;
        if ((currentCartQuantity + quantity) > availableQuantity) {
          const error = new Error(`Not enough stock for ${product.title} (${variant.title}). Only ${availableQuantity} left.`);
          reject(error);
          return;
        }
      }

      setCartItems(prevItems => {
        if (custom) {
          return [
            ...prevItems,
            {
              product,
              variant,
              quantity,
              lineId: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
              custom,
            },
          ];
        }
        const existingItem = prevItems.find(item => item.variant.id === variant.id);
        if (existingItem) {
          return prevItems.map(item =>
            item.variant.id === variant.id
              ? { ...item, quantity: item.quantity + quantity }
              : item
          );
        }
        return [...prevItems, { product, variant, quantity, lineId: variant.id }];
      });
      resolve();
    });
  }, [cartItems]);

  const removeFromCart = useCallback((lineId) => {
    setCartItems(prevItems => prevItems.filter(item => item.lineId !== lineId));
  }, []);

  const updateQuantity = useCallback((lineId, quantity) => {
    setCartItems(prevItems =>
      prevItems.map(item =>
        item.lineId === lineId ? { ...item, quantity } : item
      )
    );
  }, []);

  const clearCart = useCallback(() => {
    setCartItems([]);
  }, []);

  const getCartTotal = useCallback(() => {
    if (cartItems.length === 0) return '';
    const currencyInfo = cartItems[0].custom?.currencyInfo || cartItems[0].variant.currency_info;
    return formatCurrency(cartItems.reduce((total, item) => {
      const price = item.custom?.priceInCents ?? item.variant.sale_price_in_cents ?? item.variant.price_in_cents;
      return total + price * item.quantity;
    }, 0), currencyInfo);
  }, [cartItems]);

  const value = useMemo(() => ({
    cartItems,
    addToCart,
    removeFromCart,
    updateQuantity,
    clearCart,
    getCartTotal,
  }), [cartItems, addToCart, removeFromCart, updateQuantity, clearCart, getCartTotal]);

  return (
    <CartContext.Provider value={value}>
      {children}
    </CartContext.Provider>
  )
};
