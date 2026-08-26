import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { inventoryApi } from '@/lib/inventoryClient';

const InventoryContext = createContext(null);

// How often the availability map is refreshed while a tab is open. Stock also
// refreshes whenever the tab regains focus and after every add-to-cart, so a
// bouquet that sells out disappears for everyone else almost immediately.
const POLL_INTERVAL_MS = 30_000;

export function InventoryProvider({ children }) {
  const [byVariant, setByVariant] = useState({});
  const [byOption, setByOption] = useState({});
  const [loaded, setLoaded] = useState(false);
  const inFlight = useRef(null);

  const refresh = useCallback(async () => {
    if (inFlight.current) return inFlight.current;
    const request = inventoryApi
      .availability()
      .then((data) => {
        setByVariant(data.byVariant || {});
        setByOption(data.byOption || {});
        setLoaded(true);
        return data;
      })
      .catch(() => {
        // Inventory is an enhancement: if the API is unreachable the shop keeps
        // working exactly as it did before, with no stock badges.
        setLoaded(true);
        return null;
      })
      .finally(() => {
        inFlight.current = null;
      });
    inFlight.current = request;
    return request;
  }, []);

  useEffect(() => {
    refresh();
    const timer = setInterval(refresh, POLL_INTERVAL_MS);
    const onFocus = () => refresh();
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onFocus);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onFocus);
    };
  }, [refresh]);

  // Availability for a storefront variant. `null` available means the product
  // is not stock-tracked and stays unlimited.
  const variantStock = useCallback(
    (variantId) => (variantId ? byVariant[variantId] || null : null),
    [byVariant],
  );

  const optionStock = useCallback(
    (optionKey) => (optionKey ? byOption[optionKey] || null : null),
    [byOption],
  );

  // How many of a variant a customer may still add, taking the per-order cap
  // into account. `Infinity` when the product is untracked.
  const maxAddable = useCallback(
    (variantId) => {
      const entry = variantId ? byVariant[variantId] : null;
      if (!entry) return Infinity; // not stock-tracked at all
      const cap = entry.max_per_order > 0 ? entry.max_per_order : Infinity;
      if (!entry.track_inventory) return cap;
      return Math.min(entry.available ?? 0, cap);
    },
    [byVariant],
  );

  const value = useMemo(
    () => ({ byVariant, byOption, loaded, refresh, variantStock, optionStock, maxAddable }),
    [byVariant, byOption, loaded, refresh, variantStock, optionStock, maxAddable],
  );

  return <InventoryContext.Provider value={value}>{children}</InventoryContext.Provider>;
}

export function useInventory() {
  const ctx = useContext(InventoryContext);
  if (!ctx) {
    // Rendering outside the provider must never crash a page.
    return {
      byVariant: {},
      byOption: {},
      loaded: false,
      refresh: () => Promise.resolve(null),
      variantStock: () => null,
      optionStock: () => null,
      maxAddable: () => Infinity,
    };
  }
  return ctx;
}

export default useInventory;
