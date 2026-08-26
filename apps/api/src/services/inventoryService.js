import pb from '../utils/pocketbaseClient.js';
import logger from '../utils/logger.js';

// ---------------------------------------------------------------------------
// Concurrency control
// ---------------------------------------------------------------------------
// PocketBase does not expose multi-record transactions over its REST API, so
// stock mutations are serialised inside this (single) API process with a
// per-key promise chain. Every read-modify-write on an inventory item runs
// while holding the lock for that item, which is what stops two simultaneous
// checkouts from selling the same last bouquet twice.
const locks = new Map();

export function withLock(key, fn) {
  const previous = locks.get(key) || Promise.resolve();
  const run = previous.catch(() => {}).then(() => fn());
  const tail = run.catch(() => {});
  locks.set(key, tail);
  tail.then(() => {
    // Only the last waiter clears the entry, so the map does not grow forever.
    if (locks.get(key) === tail) locks.delete(key);
  });
  return run;
}

// Runs `fn` while holding the locks for every key in `keys` (sorted, so two
// concurrent callers acquire them in the same order and cannot deadlock).
export function withLocks(keys, fn) {
  const ordered = [...new Set(keys)].sort();
  if (ordered.length === 0) return Promise.resolve().then(fn);
  const acquire = (index) => {
    if (index >= ordered.length) return Promise.resolve().then(fn);
    return withLock(ordered[index], () => acquire(index + 1));
  };
  return acquire(0);
}

export const RESERVATION_TTL_MINUTES = Number(process.env.STOCK_RESERVATION_TTL_MINUTES) || 10;

const num = (value) => Number(value) || 0;

export function availableOf(item) {
  if (!item) return 0;
  if (!item.track_inventory) return Infinity;
  return Math.max(0, num(item.quantity) - num(item.reserved));
}

export function stockStateOf(item) {
  if (!item || !item.track_inventory) return 'in_stock';
  const available = availableOf(item);
  if (available <= 0) return 'out_of_stock';
  if (available <= Math.max(1, num(item.low_stock_threshold))) return 'low_stock';
  return 'in_stock';
}

// ---------------------------------------------------------------------------
// Lookups
// ---------------------------------------------------------------------------
export async function listActiveItems() {
  return pb.collection('inventory_items').getFullList({ sort: 'name', batch: 500 });
}

export async function findItemByVariantId(variantId) {
  if (!variantId) return null;
  try {
    return await pb
      .collection('inventory_items')
      .getFirstListItem(pb.filter('external_variant_id = {:v}', { v: variantId }));
  } catch {
    return null;
  }
}

export async function findItemByOptionKey(optionKey) {
  if (!optionKey) return null;
  try {
    return await pb
      .collection('inventory_items')
      .getFirstListItem(pb.filter('option_key = {:k}', { k: optionKey }));
  } catch {
    return null;
  }
}

export async function getRecipeFor(bouquetItemId) {
  if (!bouquetItemId) return [];
  try {
    return await pb.collection('bouquet_recipes').getFullList({
      filter: pb.filter('bouquet = {:b} && is_active = true', { b: bouquetItemId }),
      expand: 'component',
      batch: 200,
    });
  } catch {
    return [];
  }
}

// ---------------------------------------------------------------------------
// Requirement resolution
// ---------------------------------------------------------------------------
// Turns cart lines into a flat list of { itemId, quantity } stock requirements.
// A store product consumes its own stock record plus every component in its
// recipe; a Build-Your-Bouquet design consumes its flowers, wrapping, ribbon,
// card and add-ons. Anything with no inventory record (or with tracking off)
// is simply skipped — untracked products stay sellable, exactly as before.
export async function resolveRequirements(items) {
  const requirements = new Map(); // itemId -> { item, quantity }
  const unknownLines = [];

  const addRequirement = (item, quantity) => {
    if (!item || !item.track_inventory || quantity <= 0) return;
    const current = requirements.get(item.id);
    if (current) current.quantity += quantity;
    else requirements.set(item.id, { item, quantity });
  };

  for (const line of items || []) {
    const lineQty = Math.max(1, parseInt(line.quantity, 10) || 1);

    if (line.custom) {
      const design = line.custom.design || line.design || null;
      if (!design) {
        unknownLines.push(line.custom.title || 'Custom bouquet');
        continue;
      }
      const flower = await findItemByOptionKey(design.flowerType);
      const flowerCount = Math.max(1, parseInt(design.quantity, 10) || 1);
      addRequirement(flower, flowerCount * lineQty);

      const wrapping = await findItemByOptionKey(design.wrapping);
      addRequirement(wrapping, lineQty);

      if (design.ribbon && design.ribbon !== 'none') {
        addRequirement(await findItemByOptionKey(design.ribbon), lineQty);
      }
      if (design.card) {
        addRequirement(await findItemByOptionKey('greeting_card'), lineQty);
      }
      for (const addon of design.addons || []) {
        addRequirement(await findItemByOptionKey(addon), lineQty);
      }
      continue;
    }

    const item = await findItemByVariantId(line.variant_id);
    if (!item) continue; // untracked catalogue product — unlimited
    addRequirement(item, lineQty);

    const recipe = await getRecipeFor(item.id);
    for (const row of recipe) {
      const component = row.expand?.component;
      const perBouquet = Math.max(0, parseInt(row.quantity, 10) || 0);
      if (component && perBouquet > 0) addRequirement(component, perBouquet * lineQty);
    }
  }

  return { requirements: [...requirements.values()], unknownLines };
}

// Re-reads every requirement fresh and reports what is short.
export async function checkAvailability(requirements) {
  const shortages = [];
  for (const req of requirements) {
    const fresh = await pb.collection('inventory_items').getOne(req.item.id);
    const available = availableOf(fresh);
    if (!fresh.is_active) {
      shortages.push({ sku: fresh.sku, name: fresh.name, requested: req.quantity, available: 0, inactive: true });
      continue;
    }
    if (available < req.quantity) {
      shortages.push({ sku: fresh.sku, name: fresh.name, requested: req.quantity, available });
    }
  }
  return shortages;
}

// ---------------------------------------------------------------------------
// History
// ---------------------------------------------------------------------------
export async function logHistory(entry) {
  try {
    await pb.collection('inventory_history').create({
      inventory_item: entry.itemId,
      change: entry.change || 0,
      previous_quantity: entry.previousQuantity ?? 0,
      new_quantity: entry.newQuantity ?? 0,
      previous_reserved: entry.previousReserved ?? 0,
      new_reserved: entry.newReserved ?? 0,
      reason: entry.reason,
      order_number: entry.orderNumber || '',
      reservation_code: entry.reservationCode || '',
      admin: entry.adminId || '',
      admin_label: entry.adminLabel || '',
      notes: entry.notes || '',
    });
  } catch (err) {
    logger.error('Failed to write inventory history:', err?.message || err);
  }
}

// ---------------------------------------------------------------------------
// Reservations
// ---------------------------------------------------------------------------
export async function findReservations(reservationCode, status) {
  const filter = status
    ? pb.filter('reservation_code = {:c} && status = {:s}', { c: reservationCode, s: status })
    : pb.filter('reservation_code = {:c}', { c: reservationCode });
  return pb.collection('stock_reservations').getFullList({ filter, batch: 200 });
}

// Reserves stock for a cart. Atomic per item: availability is re-checked under
// the lock, so two simultaneous checkouts can never both take the last unit.
// Throws a 409 error carrying `shortages` when the cart cannot be satisfied.
export async function reserveStock({ items, reservationCode, ownerId, source = 'checkout', ttlMinutes }) {
  const existing = await findReservations(reservationCode, 'active');
  if (existing.length > 0) {
    return { reservationCode, reservations: existing, reused: true };
  }

  const { requirements } = await resolveRequirements(items);
  if (requirements.length === 0) {
    return { reservationCode, reservations: [], reused: false };
  }

  const ttl = ttlMinutes || RESERVATION_TTL_MINUTES;
  const expiresAt = new Date(Date.now() + ttl * 60 * 1000).toISOString();

  return withLocks(
    requirements.map((r) => `item:${r.item.id}`),
    async () => {
      const shortages = await checkAvailability(requirements);
      if (shortages.length > 0) {
        const err = new Error('Some items are no longer available in the requested quantity');
        err.status = 409;
        err.shortages = shortages;
        throw err;
      }

      const created = [];
      try {
        for (const req of requirements) {
          const fresh = await pb.collection('inventory_items').getOne(req.item.id);
          const previousReserved = num(fresh.reserved);
          await pb.collection('inventory_items').update(fresh.id, {
            reserved: previousReserved + req.quantity,
          });
          const reservation = await pb.collection('stock_reservations').create({
            reservation_code: reservationCode,
            inventory_item: fresh.id,
            quantity: req.quantity,
            status: 'active',
            expires_at: expiresAt,
            source,
            owner: ownerId || null,
          });
          created.push(reservation);
          await logHistory({
            itemId: fresh.id,
            change: 0,
            previousQuantity: num(fresh.quantity),
            newQuantity: num(fresh.quantity),
            previousReserved,
            newReserved: previousReserved + req.quantity,
            reason: 'order_reserved',
            reservationCode,
            notes: `Reserved ${req.quantity} for ${ttl} minutes`,
          });
        }
      } catch (err) {
        // Roll back whatever this call already reserved so a partial failure
        // never leaves stock stuck in "reserved".
        for (const reservation of created) {
          try {
            const item = await pb.collection('inventory_items').getOne(reservation.inventory_item);
            await pb.collection('inventory_items').update(item.id, {
              reserved: Math.max(0, num(item.reserved) - num(reservation.quantity)),
            });
            await pb.collection('stock_reservations').update(reservation.id, { status: 'released' });
          } catch (rollbackErr) {
            logger.error('Reservation rollback failed:', rollbackErr?.message || rollbackErr);
          }
        }
        throw err;
      }

      return { reservationCode, reservations: created, expiresAt, reused: false };
    },
  );
}

// Links an existing reservation set to the order it belongs to.
export async function attachReservationToOrder(reservationCode, order) {
  const reservations = await findReservations(reservationCode, 'active');
  for (const reservation of reservations) {
    try {
      await pb.collection('stock_reservations').update(reservation.id, {
        order: order.id,
        order_number: order.order_number || '',
      });
    } catch (err) {
      logger.error('Failed to attach reservation to order:', err?.message || err);
    }
  }
  return reservations.length;
}

// Final deduction — only ever called after a payment is verified server-side
// (or when a Cash-on-Delivery order is placed, which allocates the goods).
export async function commitReservation(reservationCode, { orderNumber } = {}) {
  const reservations = await findReservations(reservationCode, 'active');
  if (reservations.length === 0) return { committed: 0 };

  return withLocks(
    reservations.map((r) => `item:${r.inventory_item}`),
    async () => {
      let committed = 0;
      for (const reservation of reservations) {
        try {
          const item = await pb.collection('inventory_items').getOne(reservation.inventory_item);
          const qty = num(reservation.quantity);
          const previousQuantity = num(item.quantity);
          const previousReserved = num(item.reserved);
          await pb.collection('inventory_items').update(item.id, {
            quantity: Math.max(0, previousQuantity - qty),
            reserved: Math.max(0, previousReserved - qty),
            sold: num(item.sold) + qty,
          });
          await pb.collection('stock_reservations').update(reservation.id, { status: 'committed' });
          await logHistory({
            itemId: item.id,
            change: -qty,
            previousQuantity,
            newQuantity: Math.max(0, previousQuantity - qty),
            previousReserved,
            newReserved: Math.max(0, previousReserved - qty),
            reason: 'order_sold',
            orderNumber: orderNumber || reservation.order_number || '',
            reservationCode,
          });
          committed += 1;
        } catch (err) {
          logger.error('Failed to commit reservation row:', err?.message || err);
        }
      }
      return { committed };
    },
  );
}

// Returns held stock to the pool — payment failed, cart abandoned, or the
// hold simply expired.
export async function releaseReservation(reservationCode, reason = 'order_released') {
  const reservations = await findReservations(reservationCode, 'active');
  if (reservations.length === 0) return { released: 0 };

  return withLocks(
    reservations.map((r) => `item:${r.inventory_item}`),
    async () => {
      let released = 0;
      for (const reservation of reservations) {
        try {
          const item = await pb.collection('inventory_items').getOne(reservation.inventory_item);
          const qty = num(reservation.quantity);
          const previousReserved = num(item.reserved);
          await pb.collection('inventory_items').update(item.id, {
            reserved: Math.max(0, previousReserved - qty),
          });
          await pb.collection('stock_reservations').update(reservation.id, {
            status: reason === 'reservation_expired' ? 'expired' : 'released',
          });
          await logHistory({
            itemId: item.id,
            change: 0,
            previousQuantity: num(item.quantity),
            newQuantity: num(item.quantity),
            previousReserved,
            newReserved: Math.max(0, previousReserved - qty),
            reason,
            orderNumber: reservation.order_number || '',
            reservationCode,
          });
          released += 1;
        } catch (err) {
          logger.error('Failed to release reservation row:', err?.message || err);
        }
      }
      return { released };
    },
  );
}

// Puts already-sold units back on the shelf (admin cancels or refunds a paid
// order). Committed reservations are the source of truth for how much to
// return, so an order can never be restocked twice.
export async function returnReservationToStock(reservationCode, { orderNumber, adminId, adminLabel } = {}) {
  const reservations = await findReservations(reservationCode, 'committed');
  if (reservations.length === 0) return { returned: 0 };

  return withLocks(
    reservations.map((r) => `item:${r.inventory_item}`),
    async () => {
      let returned = 0;
      for (const reservation of reservations) {
        try {
          const item = await pb.collection('inventory_items').getOne(reservation.inventory_item);
          const qty = num(reservation.quantity);
          const previousQuantity = num(item.quantity);
          await pb.collection('inventory_items').update(item.id, {
            quantity: previousQuantity + qty,
            sold: Math.max(0, num(item.sold) - qty),
            returned: num(item.returned) + qty,
          });
          await pb.collection('stock_reservations').update(reservation.id, { status: 'released' });
          await logHistory({
            itemId: item.id,
            change: qty,
            previousQuantity,
            newQuantity: previousQuantity + qty,
            previousReserved: num(item.reserved),
            newReserved: num(item.reserved),
            reason: 'order_returned',
            orderNumber: orderNumber || reservation.order_number || '',
            reservationCode,
            adminId: adminId || null,
            adminLabel: adminLabel || '',
          });
          returned += 1;
        } catch (err) {
          logger.error('Failed to return reservation row:', err?.message || err);
        }
      }
      return { returned };
    },
  );
}

// Sweeps holds whose TTL elapsed. Called on a timer and opportunistically
// before availability is read, so expired holds never block a sale.
export async function expireStaleReservations() {
  let stale = [];
  try {
    stale = await pb.collection('stock_reservations').getFullList({
      filter: pb.filter('status = "active" && expires_at != "" && expires_at < {:now}', {
        // PocketBase stores dates with a space separator; an ISO "T" would
        // sort above every stored value and expire live reservations.
        now: new Date().toISOString().replace('T', ' '),
      }),
      batch: 200,
    });
  } catch (err) {
    logger.error('Failed to scan expired reservations:', err?.message || err);
    return { expired: 0 };
  }
  const codes = [...new Set(stale.map((r) => r.reservation_code))];
  let expired = 0;
  for (const code of codes) {
    const result = await releaseReservation(code, 'reservation_expired');
    expired += result.released;
  }
  return { expired };
}

let sweepTimer = null;
export function startReservationSweeper(intervalMs = 60_000) {
  if (sweepTimer) return sweepTimer;
  sweepTimer = setInterval(() => {
    expireStaleReservations().catch((err) =>
      logger.error('Reservation sweep failed:', err?.message || err),
    );
  }, intervalMs);
  if (sweepTimer.unref) sweepTimer.unref();
  return sweepTimer;
}

// ---------------------------------------------------------------------------
// Admin stock movements
// ---------------------------------------------------------------------------
export async function adjustStock(itemId, { delta, setTo, reason, notes, adminId, adminLabel }) {
  return withLock(`item:${itemId}`, async () => {
    const item = await pb.collection('inventory_items').getOne(itemId);
    const previousQuantity = num(item.quantity);
    const nextQuantity =
      setTo !== undefined && setTo !== null
        ? Math.max(0, parseInt(setTo, 10) || 0)
        : Math.max(0, previousQuantity + (parseInt(delta, 10) || 0));
    const updated = await pb.collection('inventory_items').update(itemId, { quantity: nextQuantity });
    await logHistory({
      itemId,
      change: nextQuantity - previousQuantity,
      previousQuantity,
      newQuantity: nextQuantity,
      previousReserved: num(item.reserved),
      newReserved: num(item.reserved),
      reason:
        reason ||
        (setTo !== undefined && setTo !== null
          ? 'manual_set'
          : nextQuantity >= previousQuantity
            ? 'manual_add'
            : 'manual_remove'),
      adminId: adminId || null,
      adminLabel: adminLabel || '',
      notes: notes || '',
    });
    return updated;
  });
}

export async function lowStockItems() {
  const items = await pb.collection('inventory_items').getFullList({
    filter: 'track_inventory = true && is_active = true',
    batch: 500,
  });
  return items
    .filter((item) => availableOf(item) <= Math.max(1, num(item.low_stock_threshold)))
    .map((item) => ({
      id: item.id,
      sku: item.sku,
      name: item.name,
      available: availableOf(item),
      quantity: num(item.quantity),
      reserved: num(item.reserved),
      threshold: num(item.low_stock_threshold),
      state: stockStateOf(item),
    }));
}

export default {
  availableOf,
  stockStateOf,
  resolveRequirements,
  checkAvailability,
  reserveStock,
  commitReservation,
  releaseReservation,
  returnReservationToStock,
  attachReservationToOrder,
  expireStaleReservations,
  startReservationSweeper,
  adjustStock,
  lowStockItems,
};
