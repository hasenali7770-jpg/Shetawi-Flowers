import { Router } from 'express';
import pb from '../utils/pocketbaseClient.js';
import { auth, requireAdmin } from '../middleware/auth.js';
import {
  availableOf,
  stockStateOf,
  resolveRequirements,
  checkAvailability,
  reserveStock,
  releaseReservation,
  expireStaleReservations,
  adjustStock,
  lowStockItems,
  findItemByVariantId,
  getRecipeFor,
  RESERVATION_TTL_MINUTES,
} from '../services/inventoryService.js';

const router = Router();

const num = (value) => Number(value) || 0;

// Public shape of an inventory item — stock levels only, no internal notes.
function publicItem(item, available) {
  return {
    id: item.id,
    sku: item.sku,
    name: item.name,
    item_type: item.item_type,
    option_key: item.option_key || '',
    external_variant_id: item.external_variant_id || '',
    external_product_id: item.external_product_id || '',
    track_inventory: !!item.track_inventory,
    is_active: !!item.is_active,
    available: available === Infinity ? null : available,
    max_per_order: num(item.max_per_order),
    low_stock_threshold: num(item.low_stock_threshold),
    state: item.is_active ? stockStateOf(item) : 'out_of_stock',
  };
}

// Full admin shape — everything the inventory table needs.
function adminItem(item) {
  const available = availableOf(item);
  return {
    ...publicItem(item, available),
    name_ar: item.name_ar || '',
    name_ku: item.name_ku || '',
    category: item.category || '',
    image_url: item.image_url || '',
    quantity: num(item.quantity),
    reserved: num(item.reserved),
    sold: num(item.sold),
    returned: num(item.returned),
    unit_price_cents: num(item.unit_price_cents),
    notes: item.notes || '',
    created: item.created,
    updated: item.updated,
  };
}

// ---------------------------------------------------------------------------
// Public — availability
// ---------------------------------------------------------------------------

// Whole-catalogue availability map. The storefront calls this once and keys by
// variant id / option key, so stock badges stay near real-time without a
// request per product.
router.get('/availability', async (req, res) => {
  await expireStaleReservations().catch(() => {});
  const items = await pb.collection('inventory_items').getFullList({ batch: 500 });
  const byId = new Map(items.map((item) => [item.id, item]));

  // A bouquet can never be more available than its scarcest component, so
  // recipes are folded in here — the storefront reads this one map.
  const recipeCaps = new Map();
  try {
    const recipes = await pb.collection('bouquet_recipes').getFullList({
      filter: 'is_active = true',
      batch: 500,
    });
    for (const row of recipes) {
      const component = byId.get(row.component);
      const per = Math.max(1, num(row.quantity));
      if (!component || !component.track_inventory) continue;
      const cap = Math.floor(availableOf(component) / per);
      const current = recipeCaps.has(row.bouquet) ? recipeCaps.get(row.bouquet) : Infinity;
      recipeCaps.set(row.bouquet, Math.min(current, cap));
    }
  } catch {
    /* recipes are optional */
  }

  const byVariant = {};
  const byOption = {};
  const bySku = {};
  for (const item of items) {
    let available = availableOf(item);
    if (recipeCaps.has(item.id) && item.track_inventory) {
      available = Math.min(available, Math.max(0, recipeCaps.get(item.id)));
    }
    const entry = publicItem(item, available);
    if (recipeCaps.has(item.id) && item.track_inventory && available <= 0) {
      entry.state = 'out_of_stock';
    }
    if (item.external_variant_id) byVariant[item.external_variant_id] = entry;
    if (item.option_key) byOption[item.option_key] = entry;
    bySku[item.sku] = entry;
  }
  res.json({
    byVariant,
    byOption,
    bySku,
    reservationTtlMinutes: RESERVATION_TTL_MINUTES,
    generatedAt: new Date().toISOString(),
  });
});

// Availability for a single storefront product variant, including whatever its
// recipe allows (a bouquet is unavailable once any component runs out).
router.get('/availability/variant/:variantId', async (req, res) => {
  await expireStaleReservations().catch(() => {});
  const item = await findItemByVariantId(req.params.variantId);
  if (!item) {
    return res.json({ tracked: false, available: null, state: 'in_stock' });
  }
  let available = availableOf(item);
  const recipe = await getRecipeFor(item.id);
  for (const row of recipe) {
    const component = row.expand?.component;
    const per = Math.max(1, num(row.quantity));
    if (component && component.track_inventory) {
      available = Math.min(available, Math.floor(availableOf(component) / per));
    }
  }
  res.json({
    tracked: !!item.track_inventory,
    available: item.track_inventory ? available : null,
    maxPerOrder: num(item.max_per_order),
    state: !item.is_active || (item.track_inventory && available <= 0)
      ? 'out_of_stock'
      : stockStateOf(item),
  });
});

// Validates a whole cart without reserving anything — used by the cart drawer
// and the checkout page before the customer commits.
router.post('/check', async (req, res) => {
  await expireStaleReservations().catch(() => {});
  const { items } = req.body;
  if (!Array.isArray(items)) {
    return res.status(422).json({ error: 'items must be an array' });
  }
  const { requirements, unknownLines } = await resolveRequirements(items);
  const shortages = await checkAvailability(requirements);
  res.json({ ok: shortages.length === 0, shortages, unknownLines });
});

// ---------------------------------------------------------------------------
// Auth — reservations
// ---------------------------------------------------------------------------

// Takes a short-lived hold on the cart so the customer can finish paying.
router.post('/reserve', auth, async (req, res) => {
  const { items, reservationCode } = req.body;
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(422).json({ error: 'Cart is empty' });
  }
  if (!reservationCode) {
    return res.status(422).json({ error: 'reservationCode is required' });
  }
  await expireStaleReservations().catch(() => {});
  try {
    const result = await reserveStock({
      items,
      reservationCode,
      ownerId: req.user.id,
      source: 'checkout',
    });
    res.json({
      reservationCode: result.reservationCode,
      expiresAt: result.expiresAt || null,
      held: result.reservations.length,
      reused: !!result.reused,
      ttlMinutes: RESERVATION_TTL_MINUTES,
    });
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message, shortages: err.shortages || [] });
  }
});

router.post('/release', auth, async (req, res) => {
  const { reservationCode } = req.body;
  if (!reservationCode) {
    return res.status(422).json({ error: 'reservationCode is required' });
  }
  const result = await releaseReservation(reservationCode, 'order_released');
  res.json(result);
});

// ---------------------------------------------------------------------------
// Admin
// ---------------------------------------------------------------------------

router.get('/admin/overview', auth, requireAdmin, async (req, res) => {
  await expireStaleReservations().catch(() => {});
  const items = await pb.collection('inventory_items').getFullList({ batch: 500 });
  const tracked = items.filter((i) => i.track_inventory && i.is_active);

  const inStock = tracked.filter((i) => stockStateOf(i) === 'in_stock').length;
  const low = tracked.filter((i) => stockStateOf(i) === 'low_stock').length;
  const out = tracked.filter((i) => stockStateOf(i) === 'out_of_stock').length;
  const totalFlowers = items
    .filter((i) => i.item_type === 'flower')
    .reduce((sum, i) => sum + num(i.quantity), 0);
  const totalBouquets = items
    .filter((i) => i.item_type === 'bouquet')
    .reduce((sum, i) => sum + num(i.quantity), 0);
  const reservedUnits = items.reduce((sum, i) => sum + num(i.reserved), 0);

  const dayStart = new Date();
  dayStart.setHours(0, 0, 0, 0);
  let soldToday = 0;
  try {
    const todaysMoves = await pb.collection('inventory_history').getFullList({
      filter: pb.filter('reason = "order_sold" && created >= {:from}', {
        // PocketBase stores dates with a space separator, not the ISO "T".
        from: dayStart.toISOString().replace('T', ' '),
      }),
      batch: 500,
    });
    soldToday = todaysMoves.reduce((sum, m) => sum + Math.abs(num(m.change)), 0);
  } catch {
    soldToday = 0;
  }

  res.json({
    totalProducts: items.length,
    trackedProducts: tracked.length,
    inStock,
    lowStock: low,
    outOfStock: out,
    totalFlowers,
    totalBouquets,
    reservedUnits,
    soldToday,
  });
});

router.get('/admin/items', auth, requireAdmin, async (req, res) => {
  await expireStaleReservations().catch(() => {});
  const { search, type, status, sort = 'name', page = 1, perPage = 50 } = req.query;

  const filters = [];
  if (type && type !== 'all') filters.push(pb.filter('item_type = {:t}', { t: type }));
  if (search) {
    filters.push(
      pb.filter('(name ~ {:q} || sku ~ {:q} || name_ar ~ {:q} || category ~ {:q})', { q: search }),
    );
  }

  const list = await pb.collection('inventory_items').getList(
    Math.max(1, parseInt(page, 10) || 1),
    Math.min(200, parseInt(perPage, 10) || 50),
    {
      filter: filters.join(' && ') || undefined,
      sort,
    },
  );

  let mapped = list.items.map(adminItem);
  if (status && status !== 'all') mapped = mapped.filter((i) => i.state === status);

  res.json({
    items: mapped,
    page: list.page,
    perPage: list.perPage,
    totalItems: list.totalItems,
    totalPages: list.totalPages,
  });
});

router.post('/admin/items', auth, requireAdmin, async (req, res) => {
  const body = req.body || {};
  if (!body.sku || !body.name || !body.item_type) {
    return res.status(422).json({ error: 'sku, name and item_type are required' });
  }
  const created = await pb.collection('inventory_items').create({
    sku: String(body.sku).trim(),
    name: body.name,
    name_ar: body.name_ar || '',
    name_ku: body.name_ku || '',
    item_type: body.item_type,
    category: body.category || body.item_type,
    image_url: body.image_url || '',
    external_product_id: body.external_product_id || '',
    external_variant_id: body.external_variant_id || '',
    option_key: body.option_key || '',
    track_inventory: body.track_inventory !== false,
    quantity: Math.max(0, parseInt(body.quantity, 10) || 0),
    reserved: 0,
    sold: 0,
    returned: 0,
    low_stock_threshold: Math.max(0, parseInt(body.low_stock_threshold, 10) || 5),
    max_per_order: Math.max(0, parseInt(body.max_per_order, 10) || 0),
    unit_price_cents: Math.max(0, parseInt(body.unit_price_cents, 10) || 0),
    is_active: body.is_active !== false,
    notes: body.notes || '',
  });
  res.status(201).json({ item: adminItem(created) });
});

router.patch('/admin/items/:id', auth, requireAdmin, async (req, res) => {
  const body = req.body || {};
  const patch = {};
  for (const key of [
    'name',
    'name_ar',
    'name_ku',
    'item_type',
    'category',
    'image_url',
    'external_product_id',
    'external_variant_id',
    'option_key',
    'notes',
  ]) {
    if (body[key] !== undefined) patch[key] = body[key];
  }
  for (const key of ['low_stock_threshold', 'max_per_order', 'unit_price_cents']) {
    if (body[key] !== undefined) patch[key] = Math.max(0, parseInt(body[key], 10) || 0);
  }
  for (const key of ['track_inventory', 'is_active']) {
    if (body[key] !== undefined) patch[key] = !!body[key];
  }

  // Quantity always goes through adjustStock so every change is audited.
  if (body.quantity !== undefined) {
    await adjustStock(req.params.id, {
      setTo: body.quantity,
      reason: 'manual_set',
      notes: body.reason || '',
      adminId: req.user.id,
      adminLabel: req.user.name || req.user.email,
    });
  }

  const updated = Object.keys(patch).length
    ? await pb.collection('inventory_items').update(req.params.id, patch)
    : await pb.collection('inventory_items').getOne(req.params.id);
  res.json({ item: adminItem(updated) });
});

router.delete('/admin/items/:id', auth, requireAdmin, async (req, res) => {
  await pb.collection('inventory_items').delete(req.params.id);
  res.json({ deleted: true });
});

// Add or remove stock with a reason — the everyday "restock" action.
router.post('/admin/items/:id/adjust', auth, requireAdmin, async (req, res) => {
  const { delta, setTo, reason, notes } = req.body || {};
  if (delta === undefined && setTo === undefined) {
    return res.status(422).json({ error: 'delta or setTo is required' });
  }
  const updated = await adjustStock(req.params.id, {
    delta,
    setTo,
    reason,
    notes,
    adminId: req.user.id,
    adminLabel: req.user.name || req.user.email,
  });
  res.json({ item: adminItem(updated) });
});

router.get('/admin/history', auth, requireAdmin, async (req, res) => {
  const { itemId, reason, page = 1, perPage = 50 } = req.query;
  const filters = [];
  if (itemId) filters.push(pb.filter('inventory_item = {:i}', { i: itemId }));
  if (reason && reason !== 'all') filters.push(pb.filter('reason = {:r}', { r: reason }));

  const list = await pb.collection('inventory_history').getList(
    Math.max(1, parseInt(page, 10) || 1),
    Math.min(200, parseInt(perPage, 10) || 50),
    {
      filter: filters.join(' && ') || undefined,
      sort: '-created',
      expand: 'inventory_item',
    },
  );
  res.json({
    entries: list.items.map((entry) => ({
      id: entry.id,
      itemId: entry.inventory_item,
      itemName: entry.expand?.inventory_item?.name || '',
      itemSku: entry.expand?.inventory_item?.sku || '',
      change: num(entry.change),
      previousQuantity: num(entry.previous_quantity),
      newQuantity: num(entry.new_quantity),
      reason: entry.reason,
      orderNumber: entry.order_number || '',
      adminLabel: entry.admin_label || '',
      notes: entry.notes || '',
      created: entry.created,
    })),
    page: list.page,
    totalItems: list.totalItems,
    totalPages: list.totalPages,
  });
});

router.get('/admin/alerts', auth, requireAdmin, async (req, res) => {
  const items = await lowStockItems();
  res.json({ alerts: items });
});

// ---- Recipes ----

router.get('/admin/recipes/:bouquetId', auth, requireAdmin, async (req, res) => {
  const rows = await getRecipeFor(req.params.bouquetId);
  res.json({
    components: rows.map((row) => ({
      id: row.id,
      componentId: row.component,
      componentName: row.expand?.component?.name || '',
      componentSku: row.expand?.component?.sku || '',
      quantity: num(row.quantity),
    })),
  });
});

router.post('/admin/recipes', auth, requireAdmin, async (req, res) => {
  const { bouquetId, componentId, quantity } = req.body || {};
  if (!bouquetId || !componentId) {
    return res.status(422).json({ error: 'bouquetId and componentId are required' });
  }
  if (bouquetId === componentId) {
    return res.status(422).json({ error: 'A bouquet cannot be its own component' });
  }
  const qty = Math.max(1, parseInt(quantity, 10) || 1);
  let existing = null;
  try {
    existing = await pb
      .collection('bouquet_recipes')
      .getFirstListItem(pb.filter('bouquet = {:b} && component = {:c}', { b: bouquetId, c: componentId }));
  } catch {
    existing = null;
  }
  const row = existing
    ? await pb.collection('bouquet_recipes').update(existing.id, { quantity: qty, is_active: true })
    : await pb.collection('bouquet_recipes').create({
        bouquet: bouquetId,
        component: componentId,
        quantity: qty,
        is_active: true,
      });
  res.json({ component: { id: row.id, componentId, quantity: qty } });
});

router.delete('/admin/recipes/:id', auth, requireAdmin, async (req, res) => {
  await pb.collection('bouquet_recipes').delete(req.params.id);
  res.json({ deleted: true });
});

// ---- Catalogue sync ----

// The storefront catalogue lives on an origin-locked external store API that
// the backend cannot call, so the admin page fetches it in the browser and
// posts it here. Existing stock records are matched by variant id and only
// have their labels refreshed — quantities are never overwritten by a sync.
router.post('/admin/sync-catalog', auth, requireAdmin, async (req, res) => {
  const { products } = req.body || {};
  if (!Array.isArray(products)) {
    return res.status(422).json({ error: 'products must be an array' });
  }
  let created = 0;
  let updated = 0;

  for (const product of products) {
    for (const variant of product.variants || []) {
      if (!variant.id) continue;
      const existing = await findItemByVariantId(variant.id);
      const label = variant.title && variant.title !== product.title
        ? `${product.title} — ${variant.title}`
        : product.title;
      if (existing) {
        await pb.collection('inventory_items').update(existing.id, {
          name: label || existing.name,
          image_url: variant.image_url || product.image || existing.image_url || '',
          external_product_id: product.id || existing.external_product_id || '',
          unit_price_cents: Number(variant.price_in_cents) || num(existing.unit_price_cents),
        });
        updated += 1;
        continue;
      }
      const sku = String(variant.sku || `CAT-${variant.id}`).slice(0, 60);
      let duplicate = null;
      try {
        duplicate = await pb.collection('inventory_items').getFirstListItem(pb.filter('sku = {:s}', { s: sku }));
      } catch {
        duplicate = null;
      }
      if (duplicate) {
        await pb.collection('inventory_items').update(duplicate.id, {
          external_variant_id: variant.id,
          external_product_id: product.id || '',
        });
        updated += 1;
        continue;
      }
      const record = await pb.collection('inventory_items').create({
        sku,
        name: label || 'Product',
        item_type: 'bouquet',
        category: 'catalog',
        image_url: variant.image_url || product.image || '',
        external_product_id: product.id || '',
        external_variant_id: variant.id,
        // A freshly synced product starts untracked so nothing in the shop
        // goes out of stock the moment the catalogue is imported. The admin
        // turns tracking on and sets a real quantity.
        track_inventory: false,
        quantity: 0,
        reserved: 0,
        sold: 0,
        returned: 0,
        low_stock_threshold: 5,
        max_per_order: 0,
        unit_price_cents: Number(variant.price_in_cents) || 0,
        is_active: true,
      });
      await pb.collection('inventory_history').create({
        inventory_item: record.id,
        change: 0,
        previous_quantity: 0,
        new_quantity: 0,
        reason: 'catalog_sync',
        admin: req.user.id,
        admin_label: req.user.name || req.user.email,
        notes: 'Imported from the store catalogue',
      }).catch(() => {});
      created += 1;
    }
  }

  res.json({ created, updated });
});

// Convenience for the Build-Your-Bouquet page: the per-option caps it must
// respect, keyed by option id.
router.get('/options', async (req, res) => {
  await expireStaleReservations().catch(() => {});
  const items = await pb.collection('inventory_items').getFullList({
    filter: 'option_key != ""',
    batch: 500,
  });
  const options = {};
  for (const item of items) {
    options[item.option_key] = {
      available: item.track_inventory ? availableOf(item) : null,
      state: item.is_active ? stockStateOf(item) : 'out_of_stock',
      maxPerOrder: num(item.max_per_order),
      tracked: !!item.track_inventory,
    };
  }
  res.json({ options });
});

export default router;
