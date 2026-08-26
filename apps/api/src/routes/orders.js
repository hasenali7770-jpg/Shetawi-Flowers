import { Router } from 'express';
import pb from '../utils/pocketbaseClient.js';
import { auth, requireAdmin } from '../middleware/auth.js';
import {
  computeOrderTotals,
  generateOrderNumber,
  generateInvoiceNumber,
  generateTransactionId,
} from '../services/paymentService.js';
import {
  reserveStock,
  attachReservationToOrder,
  commitReservation,
  releaseReservation,
  returnReservationToStock,
  expireStaleReservations,
} from '../services/inventoryService.js';

const router = Router();

// Moves stock in step with a payment status. Stock is only deducted for good
// once a payment is verified server-side; a failed or cancelled payment puts
// the hold back, and a cancelled paid order returns the units to the shelf.
async function applyStockForPaymentStatus(order, status) {
  if (!order || !order.stock_reservation_code) return;
  const code = order.stock_reservation_code;
  if (status === 'paid') {
    if (order.stock_committed) return;
    await commitReservation(code, { orderNumber: order.order_number });
    await pb.collection('orders').update(order.id, { stock_committed: true });
    return;
  }
  if (['failed', 'cancelled', 'expired', 'refunded'].includes(status)) {
    if (order.stock_committed) {
      await returnReservationToStock(code, { orderNumber: order.order_number });
      await pb.collection('orders').update(order.id, { stock_committed: false });
      return;
    }
    await releaseReservation(code, 'order_released');
  }
}

// Public — list active delivery zones for the checkout area picker.
router.get('/delivery-zones', async (req, res) => {
  const zones = await pb.collection('delivery_zones').getFullList({
    filter: pb.filter('is_active = {:a}', { a: true }),
    sort: 'zone_name',
  });
  res.json({ zones });
});

// Auth — create a full order (order record + order_items + payment transaction).
// Server-side price calculation; the client never sends a total.
router.post('/create', auth, async (req, res) => {
  const { items, customer, delivery, paymentMethod, couponCode, idempotencyKey } = req.body;

  if (!Array.isArray(items) || items.length === 0) {
    return res.status(422).json({ error: 'Cart is empty' });
  }
  if (!paymentMethod) {
    return res.status(422).json({ error: 'Payment method is required' });
  }
  if (!idempotencyKey) {
    return res.status(422).json({ error: 'Idempotency key is required' });
  }
  if (!customer?.name || !customer?.phone || !delivery?.address) {
    return res.status(422).json({ error: 'Customer name, phone and delivery address are required' });
  }

  // Idempotency guard.
  try {
    const existing = await pb.collection('payment_transactions').getFirstListItem(
      pb.filter('idempotency_key = {:key}', { key: idempotencyKey }),
    );
    const order = await pb.collection('orders').getOne(existing.order);
    return res.json({ order, transaction: existing, duplicate: true });
  } catch (_) { /* no duplicate — continue */ }

  // Resolve delivery zone (optional) for fee/estimate.
  let zone = null;
  if (delivery.zoneCode) {
    try {
      zone = await pb.collection('delivery_zones').getFirstListItem(
        pb.filter('zone_code = {:c}', { c: delivery.zoneCode }),
      );
    } catch (_) { zone = null; }
  }

  const settingsList = await pb.collection('payment_settings').getFullList({ limit: 1 });
  const settings = settingsList[0] || {};

  let totals;
  try {
    totals = await computeOrderTotals(items, paymentMethod, settings, couponCode, pb);
  } catch (err) {
    return res.status(err.status || 422).json({ error: err.message });
  }

  // Apply zone delivery fee when no COD fee was set.
  let deliveryFee = totals.delivery_fee_cents;
  let estimatedTime = '';
  if (zone) {
    const zoneFee = Number(zone.get('delivery_fee_cents')) || 0;
    if (paymentMethod !== 'cod' && zoneFee > 0) {
      deliveryFee = zoneFee;
    }
    const hours = Number(zone.get('estimated_delivery_hours')) || 0;
    if (hours > 0) estimatedTime = `${hours}h`;
    // COD zone restrictions.
    if (paymentMethod === 'cod') {
      if (!zone.get('cod_enabled')) {
        return res.status(422).json({ error: 'Cash on Delivery is not available in this zone' });
      }
      const codMax = Number(zone.get('cod_max_amount_cents')) || 0;
      if (codMax > 0 && totals.total_cents > codMax) {
        return res.status(422).json({ error: 'Order amount exceeds Cash on Delivery limit for this zone' });
      }
    }
  }

  const total = Math.max(0, totals.subtotal_cents + deliveryFee + totals.tax_cents - totals.discount_cents);

  const countRes = await pb.collection('orders').getList(1, 1, { sort: '-created' });
  const orderNumber = generateOrderNumber(countRes.totalItems);
  const invoiceNumber = generateInvoiceNumber(orderNumber);

  // Stock hold taken before the order exists, so a sold-out item is rejected
  // here rather than after the customer has an order number.
  await expireStaleReservations().catch(() => {});
  try {
    await reserveStock({
      items,
      reservationCode: idempotencyKey,
      ownerId: req.user.id,
      source: 'order',
    });
  } catch (err) {
    return res.status(err.status || 500).json({
      error: err.message,
      shortages: err.shortages || [],
      outOfStock: err.status === 409,
    });
  }

  const order = await pb.collection('orders').create({
    stock_reservation_code: idempotencyKey,
    stock_committed: false,
    order_number: orderNumber,
    customer_name: customer.name,
    customer_email: customer.email || '',
    customer_phone: customer.phone,
    delivery_address: delivery.address,
    delivery_city: delivery.city || '',
    delivery_area: zone ? zone.get('zone_name') : (delivery.area || ''),
    delivery_date: delivery.date || '',
    delivery_time: delivery.time || '',
    delivery_notes: delivery.notes || '',
    estimated_delivery_time: estimatedTime,
    items: totals.items,
    subtotal_cents: totals.subtotal_cents,
    coupon_code: totals.coupon ? totals.coupon.code : '',
    delivery_fee_cents: deliveryFee,
    discount_cents: totals.discount_cents,
    tax_cents: totals.tax_cents,
    total_cents: total,
    currency: totals.currency,
    payment_method: paymentMethod,
    payment_status: 'pending',
    order_status: 'new',
    invoice_number: invoiceNumber,
    owner: req.user.id,
  });

  // Create one order_items row per line.
  for (const item of totals.items) {
    await pb.collection('order_items').create({
      order: order.id,
      product_id: item.variant_id || '',
      product_name: item.title,
      product_type: item.custom ? 'custom_bouquet' : 'bouquet',
      quantity: item.quantity,
      unit_price_cents: item.unit_cents,
      total_price_cents: item.total_cents,
      image_url: item.image || '',
      customization_data: item.custom ? item.custom : null,
    });
  }

  await attachReservationToOrder(idempotencyKey, order).catch(() => {});

  // Cash on Delivery allocates the goods at order time (there is no gateway to
  // verify against). Gateway payments keep the hold until the payment is
  // verified server-side.
  if (paymentMethod === 'cod') {
    await commitReservation(idempotencyKey, { orderNumber: order.order_number }).catch(() => {});
    await pb.collection('orders').update(order.id, { stock_committed: true }).catch(() => {});
  }

  // Increment coupon usage.
  if (totals.coupon) {
    try {
      const couponRec = await pb.collection('coupons').getFirstListItem(
        pb.filter('code = {:code}', { code: totals.coupon.code }),
      );
      await pb.collection('coupons').update(couponRec.id, {
        uses: (Number(couponRec.get('uses')) || 0) + 1,
      });
    } catch (_) { /* non-fatal */ }
  }

  const txnId = generateTransactionId();
  const transaction = await pb.collection('payment_transactions').create({
    transaction_id: txnId,
    order: order.id,
    gateway: paymentMethod,
    amount_cents: total,
    currency: totals.currency,
    status: 'pending',
    idempotency_key: idempotencyKey,
    retry_count: 0,
    owner: req.user.id,
  });

  res.json({ order, transaction, payment_info: { transaction_id: txnId, status: 'pending', amount_cents: total, currency: totals.currency } });
});

// Auth — fetch a single order with items + status history (owner or admin).
router.get('/:orderId', auth, async (req, res) => {
  const order = await pb.collection('orders').getOne(req.params.orderId);
  if (order.owner !== req.user.id && req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Forbidden' });
  }
  const items = await pb.collection('order_items').getFullList({
    filter: pb.filter('order = {:o}', { o: order.id }),
  });
  const history = await pb.collection('order_status_history').getFullList({
    filter: pb.filter('order = {:o}', { o: order.id }),
    sort: '-created',
  });
  let transaction = null;
  try {
    transaction = await pb.collection('payment_transactions').getFirstListItem(
      pb.filter('order = {:o}', { o: order.id }),
    );
  } catch (_) { transaction = null; }
  res.json({ order, items, history, transaction });
});

// Auth — list the current user's orders with optional filters.
router.get('/customer/me', auth, async (req, res) => {
  const { status, paymentStatus, from, to } = req.query;
  const filters = [pb.filter('owner = {:uid}', { uid: req.user.id })];
  if (status) filters.push(pb.filter('order_status = {:s}', { s: status }));
  if (paymentStatus) filters.push(pb.filter('payment_status = {:s}', { s: paymentStatus }));
  if (from) filters.push(`created >= "${from}"`);
  if (to) filters.push(`created <= "${to}"`);
  const orders = await pb.collection('orders').getFullList({
    filter: filters.join(' && '),
    sort: '-created',
  });
  res.json({ orders });
});

// Auth — status history for an order.
router.get('/:orderId/status-history', auth, async (req, res) => {
  const order = await pb.collection('orders').getOne(req.params.orderId);
  if (order.owner !== req.user.id && req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Forbidden' });
  }
  const history = await pb.collection('order_status_history').getFullList({
    filter: pb.filter('order = {:o}', { o: order.id }),
    sort: '-created',
  });
  res.json({ history });
});

// Admin — update order status (logs to history via the PB hook).
router.patch('/:orderId/status', auth, requireAdmin, async (req, res) => {
  const { newStatus, reason, notes } = req.body;
  const valid = ['new', 'confirmed', 'preparing', 'designing_bouquet', 'ready', 'out_for_delivery', 'delivered', 'cancelled'];
  if (!valid.includes(newStatus)) {
    return res.status(422).json({ error: 'Invalid order status' });
  }
  const order = await pb.collection('orders').getOne(req.params.orderId);
  const updated = await pb.collection('orders').update(order.id, {
    order_status: newStatus,
    notes_from_admin: notes || order.notes_from_admin || '',
  });

  // Cancelling an order puts its items back on the shelf unless the admin
  // explicitly asks to keep them out of stock (damaged goods, for example).
  let stock = null;
  if (newStatus === 'cancelled' && order.order_status !== 'cancelled') {
    const returnToInventory = req.body.returnToInventory !== false;
    if (returnToInventory) {
      stock = order.stock_committed
        ? await returnReservationToStock(order.stock_reservation_code, {
            orderNumber: order.order_number,
            adminId: req.user.id,
            adminLabel: req.user.name || req.user.email,
          }).catch(() => null)
        : await releaseReservation(order.stock_reservation_code, 'order_cancelled').catch(() => null);
      if (order.stock_committed) {
        await pb.collection('orders').update(order.id, { stock_committed: false }).catch(() => {});
      }
    }
  }

  res.json({ order: updated, stock });
});

// Admin — update payment status (server-side, with idempotency).
router.patch('/:orderId/payment-status', auth, requireAdmin, async (req, res) => {
  const { newStatus, gatewayReference, gatewayResponse } = req.body;
  const valid = ['pending', 'processing', 'paid', 'failed', 'cancelled', 'refunded', 'partially_refunded', 'expired'];
  if (!valid.includes(newStatus)) {
    return res.status(422).json({ error: 'Invalid payment status' });
  }
  const order = await pb.collection('orders').getOne(req.params.orderId);
  if (order.payment_status === newStatus) {
    return res.json({ order, duplicate: true });
  }
  const updateBody = { payment_status: newStatus };
  if (gatewayReference) updateBody.transaction_reference = gatewayReference;
  const updated = await pb.collection('orders').update(order.id, updateBody);

  // Update the matching transaction too.
  try {
    const txn = await pb.collection('payment_transactions').getFirstListItem(
      pb.filter('order = {:o}', { o: order.id }),
    );
    const txnBody = { status: newStatus };
    if (gatewayReference) txnBody.gateway_reference = gatewayReference;
    if (gatewayResponse) txnBody.gateway_response = gatewayResponse;
    await pb.collection('payment_transactions').update(txn.id, txnBody);
  } catch (_) { /* no txn */ }

  await applyStockForPaymentStatus(order, newStatus).catch(() => {});

  res.json({ order: updated });
});

// Auth — cancel an order (only if payment not completed).
router.post('/:orderId/cancel', auth, async (req, res) => {
  const { reason } = req.body;
  const order = await pb.collection('orders').getOne(req.params.orderId);
  if (order.owner !== req.user.id && req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Forbidden' });
  }
  if (['paid', 'refunded', 'partially_refunded'].includes(order.payment_status)) {
    return res.status(422).json({ error: 'Cannot cancel an order with a completed payment' });
  }
  if (order.order_status === 'delivered') {
    return res.status(422).json({ error: 'Cannot cancel a delivered order' });
  }
  const updated = await pb.collection('orders').update(order.id, {
    order_status: 'cancelled',
    payment_status: 'cancelled',
    notes_from_admin: reason ? `Cancel reason: ${reason}` : (order.notes_from_admin || ''),
  });

  // Whatever the order was holding goes straight back to the shelf.
  await applyStockForPaymentStatus(order, 'cancelled').catch(() => {});

  res.json({ order: updated });
});

// Admin — reporting dashboard.
router.get('/admin/reporting', auth, requireAdmin, async (req, res) => {
  const orders = await pb.collection('orders').getFullList({ perPage: 500, sort: '-created' });
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

  let totalRevenue = 0;
  let todayRevenue = 0;
  let monthRevenue = 0;
  let dailyCount = 0;
  let paidCount = 0;
  let failedCount = 0;
  const productSales = {};
  const zoneSales = {};

  for (const o of orders) {
    const created = new Date(o.created);
    const amount = Number(o.total_cents) || 0;
    if (o.payment_status === 'paid') {
      totalRevenue += amount;
      paidCount += 1;
      if (created >= todayStart) todayRevenue += amount;
      if (created >= monthStart) monthRevenue += amount;
    } else if (o.payment_status === 'failed') {
      failedCount += 1;
    }
    if (created >= todayStart) dailyCount += 1;

    const items = o.items || [];
    for (const it of items) {
      const name = it.title || 'Unknown';
      productSales[name] = (productSales[name] || 0) + (Number(it.quantity) || 0);
    }
    const zone = o.delivery_area || 'Unknown';
    zoneSales[zone] = (zoneSales[zone] || 0) + 1;
  }

  const topProducts = Object.entries(productSales)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([name, qty]) => ({ name, quantity: qty }));
  const topZones = Object.entries(zoneSales)
    .sort((a, b) => b[1] - a[1])
    .map(([zone, count]) => ({ zone, count }));

  const successRate = orders.length > 0
    ? Math.round((paidCount / orders.length) * 100)
    : 0;

  res.json({
    dailyOrders: dailyCount,
    totalRevenue,
    todayRevenue,
    monthRevenue,
    averageOrderValue: paidCount > 0 ? Math.round(totalRevenue / paidCount) : 0,
    totalOrders: orders.length,
    paidCount,
    failedCount,
    paymentSuccessRate: successRate,
    topProducts,
    topZones,
  });
});

// Admin — list all orders with filters.
router.get('/admin/all', auth, requireAdmin, async (req, res) => {
  const { status, paymentStatus, from, to } = req.query;
  const filters = [];
  if (status) filters.push(pb.filter('order_status = {:s}', { s: status }));
  if (paymentStatus) filters.push(pb.filter('payment_status = {:s}', { s: paymentStatus }));
  if (from) filters.push(`created >= "${from}"`);
  if (to) filters.push(`created <= "${to}"`);
  const orders = await pb.collection('orders').getFullList({
    filter: filters.length ? filters.join(' && ') : undefined,
    sort: '-created',
    perPage: 500,
  });
  res.json({ orders });
});

export default router;
