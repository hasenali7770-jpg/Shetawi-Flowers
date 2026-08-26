import { Router } from 'express';
import pb from '../utils/pocketbaseClient.js';
import { auth, requireAdmin } from '../middleware/auth.js';
import {
  getProvider,
  getPublicMethods,
  computeOrderTotals,
  resolveCoupon,
  generateOrderNumber,
  generateTransactionId,
  generateInvoiceNumber,
  isGatewayConfigured,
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

async function getSettingsRecord() {
  const list = await pb.collection('payment_settings').getFullList({ limit: 1 });
  return list[0] || null;
}

async function findTxnByIdempotencyKey(key) {
  try {
    return await pb.collection('payment_transactions').getFirstListItem(
      pb.filter('idempotency_key = {:key}', { key }),
    );
  } catch {
    return null;
  }
}

// Applies the stock consequences of a payment status. Stock only leaves the
// shelf for good once the payment is verified server-side; a failed, cancelled
// or expired payment puts the hold straight back.
async function applyStockForPaymentStatus(order, status) {
  if (!order || !order.stock_reservation_code) return;
  const code = order.stock_reservation_code;
  if (status === 'paid') {
    if (order.stock_committed) return;
    await commitReservation(code, { orderNumber: order.order_number });
    await pb.collection('orders').update(order.id, { stock_committed: true });
    return;
  }
  if (['failed', 'cancelled', 'expired'].includes(status)) {
    if (order.stock_committed) {
      await returnReservationToStock(code, { orderNumber: order.order_number });
      await pb.collection('orders').update(order.id, { stock_committed: false });
      return;
    }
    await releaseReservation(code, 'order_released');
  }
}

// Public — which payment methods can customers see right now.
router.get('/methods', async (req, res) => {
  const settings = await getSettingsRecord();
  const methods = await getPublicMethods(settings || {});
  res.json(methods);
});

// Auth — validate a coupon code against the current cart and return the
// computed discount without placing the order. Lets the checkout UI show the
// applied discount live before the customer confirms.
router.post('/coupon/validate', auth, async (req, res) => {
  const { code, items, paymentMethod } = req.body;
  if (!code) {
    return res.status(422).json({ error: 'Coupon code is required' });
  }
  const settings = await getSettingsRecord();
  try {
    const totals = await computeOrderTotals(
      items || [],
      paymentMethod || 'cod',
      settings || {},
      code,
      pb,
    );
    res.json({
      valid: true,
      code: totals.coupon?.code,
      discount_type: totals.coupon?.discount_type,
      value: totals.coupon?.value,
      description: totals.coupon?.description,
      discount_cents: totals.discount_cents,
      delivery_fee_cents: totals.delivery_fee_cents,
      total_cents: totals.total_cents,
      subtotal_cents: totals.subtotal_cents,
    });
  } catch (err) {
    return res.status(err.status || 422).json({ error: err.message, valid: false });
  }
});

// Auth — create an order + transaction and initiate payment.
// Idempotency: a repeat call with the same key returns the original order
// instead of creating a duplicate charge.
router.post('/checkout', auth, async (req, res) => {
  const { items, customer, delivery, paymentMethod, idempotencyKey, couponCode } = req.body;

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

  // Idempotency guard — never charge twice for the same intent.
  const existing = await findTxnByIdempotencyKey(idempotencyKey);
  if (existing) {
    const order = await pb.collection('orders').getOne(existing.order);
    return res.json({ order, transaction: existing, duplicate: true });
  }

  const settings = await getSettingsRecord();
  const methods = await getPublicMethods(settings || {});
  const methodConfig = methods[paymentMethod];
  if (!methodConfig || !methodConfig.enabled) {
    return res.status(422).json({ error: 'Selected payment method is not available' });
  }

  // Server-side price calculation (catalog-verified). Coupon, if any, is
  // resolved and applied here — the client never sets the discount amount.
  let totals;
  try {
    totals = await computeOrderTotals(items, paymentMethod, settings || {}, couponCode, pb);
  } catch (err) {
    return res.status(err.status || 422).json({ error: err.message });
  }

  // COD restrictions.
  if (paymentMethod === 'cod') {
    if (methodConfig.minOrderCents && totals.total_cents < methodConfig.minOrderCents) {
      return res.status(422).json({ error: 'Order amount is below the Cash on Delivery minimum' });
    }
    if (methodConfig.maxOrderCents && totals.total_cents > methodConfig.maxOrderCents) {
      return res.status(422).json({ error: 'Order amount is above the Cash on Delivery maximum' });
    }
    if (
      Array.isArray(methodConfig.allowedAreas) &&
      methodConfig.allowedAreas.length > 0 &&
      delivery.area &&
      !methodConfig.allowedAreas.includes(delivery.area)
    ) {
      return res.status(422).json({ error: 'Cash on Delivery is not available in this area' });
    }
  }

  // Stock hold — taken BEFORE the order exists so two shoppers can never both
  // buy the last bouquet. The hold is keyed by the idempotency key, so a
  // repeated request reuses it instead of double-reserving.
  await expireStaleReservations().catch(() => {});
  try {
    await reserveStock({
      items,
      reservationCode: idempotencyKey,
      ownerId: req.user.id,
      source: 'checkout',
    });
  } catch (err) {
    return res.status(err.status || 500).json({
      error: err.message,
      shortages: err.shortages || [],
      outOfStock: err.status === 409,
    });
  }

  // Unique order number from the current order count.
  const countRes = await pb.collection('orders').getList(1, 1, { sort: '-created' });
  const orderNumber = generateOrderNumber(countRes.totalItems);
  const invoiceNumber = generateInvoiceNumber(orderNumber);

  const order = await pb.collection('orders').create({
    stock_reservation_code: idempotencyKey,
    stock_committed: false,
    order_number: orderNumber,
    customer_name: customer.name,
    customer_email: customer.email || '',
    customer_phone: customer.phone,
    delivery_address: delivery.address,
    delivery_city: delivery.city || '',
    delivery_area: delivery.area || '',
    delivery_date: delivery.date || '',
    delivery_time: delivery.time || '',
    delivery_notes: delivery.notes || '',
    items: totals.items,
    subtotal_cents: totals.subtotal_cents,
    coupon_code: totals.coupon ? totals.coupon.code : '',
    delivery_fee_cents: totals.delivery_fee_cents,
    discount_cents: totals.discount_cents,
    tax_cents: totals.tax_cents,
    total_cents: totals.total_cents,
    currency: totals.currency,
    payment_method: paymentMethod,
    payment_status: 'pending',
    order_status: 'new',
    invoice_number: invoiceNumber,
    owner: req.user.id,
  });

  await attachReservationToOrder(idempotencyKey, order).catch(() => {});

  // Increment the coupon's use count now that an order using it exists.
  if (totals.coupon) {
    try {
      const couponRec = await pb.collection('coupons').getFirstListItem(
        pb.filter('code = {:code}', { code: totals.coupon.code }),
      );
      await pb.collection('coupons').update(couponRec.id, {
        uses: (Number(couponRec.get('uses')) || 0) + 1,
      });
    } catch (_) {
      // Non-fatal — the order still goes through.
    }
  }

  const txnId = generateTransactionId();
  const transaction = await pb.collection('payment_transactions').create({
    transaction_id: txnId,
    order: order.id,
    gateway: paymentMethod,
    amount_cents: totals.total_cents,
    currency: totals.currency,
    status: 'pending',
    idempotency_key: idempotencyKey,
    owner: req.user.id,
  });

  const provider = getProvider(paymentMethod);
  const publicBaseUrl = process.env.PUBLIC_BASE_URL || '';
  const returnUrl = `${publicBaseUrl}/payment/result?order=${order.id}&txn=${transaction.id}`;

  let providerResult;
  try {
    providerResult = await provider.createPayment({ order, transaction, returnUrl });
  } catch (err) {
    // Failure handling: the order is NOT deleted. The customer can retry
    // payment on the same order without creating a new one.
    await pb.collection('payment_transactions').update(transaction.id, {
      status: 'failed',
      gateway_response: { error: err.message },
    });
    await pb.collection('orders').update(order.id, { payment_status: 'failed' });
    // The sale did not happen — put the held stock back immediately.
    await releaseReservation(idempotencyKey, 'order_released').catch(() => {});
    const failedOrder = await pb.collection('orders').getOne(order.id);
    return res.status(502).json({
      error: err.message,
      order: failedOrder,
      transaction: await pb.collection('payment_transactions').getOne(transaction.id),
    });
  }

  const updatedTxn = await pb.collection('payment_transactions').update(transaction.id, {
    status: providerResult.status,
    gateway_reference: providerResult.reference,
    gateway_response: providerResult.raw,
  });

  const orderPaymentStatus = paymentMethod === 'cod' ? 'pending' : providerResult.status;
  await pb.collection('orders').update(order.id, {
    payment_status: orderPaymentStatus,
    transaction_reference: providerResult.reference,
  });

  // Cash on Delivery has no gateway to verify against, so placing the order is
  // what allocates the goods — the hold is converted right away. Gateway
  // payments only deduct once the payment is verified server-side.
  if (paymentMethod === 'cod') {
    const placed = await pb.collection('orders').getOne(order.id);
    await commitReservation(idempotencyKey, { orderNumber: placed.order_number }).catch(() => {});
    await pb.collection('orders').update(order.id, { stock_committed: true }).catch(() => {});
  } else if (providerResult.status === 'paid') {
    const placed = await pb.collection('orders').getOne(order.id);
    await applyStockForPaymentStatus(placed, 'paid').catch(() => {});
  }

  const finalOrder = await pb.collection('orders').getOne(order.id);
  res.json({
    order: finalOrder,
    transaction: updatedTxn,
    redirectUrl: providerResult.redirectUrl,
    paymentMethod,
  });
});

// Auth — retry a failed payment on an existing order (no new order created).
router.post('/retry', auth, async (req, res) => {
  const { orderId, paymentMethod, idempotencyKey } = req.body;
  if (!orderId || !paymentMethod || !idempotencyKey) {
    return res.status(422).json({ error: 'orderId, paymentMethod and idempotencyKey are required' });
  }

  const order = await pb.collection('orders').getOne(orderId);
  if (order.owner !== req.user.id && req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Forbidden' });
  }

  const existing = await findTxnByIdempotencyKey(idempotencyKey);
  if (existing) {
    return res.json({ order, transaction: existing, duplicate: true });
  }

  // Retry limits: max 3 attempts per order, 5-minute cooldown between attempts.
  const priorTxns = await pb.collection('payment_transactions').getFullList({
    filter: pb.filter('order = {:o}', { o: order.id }),
    sort: '-created',
  });
  const attemptCount = priorTxns.length;
  if (attemptCount >= 3) {
    return res.status(422).json({
      error: 'Maximum retry attempts reached. Please contact support.',
      maxRetriesReached: true,
    });
  }
  if (priorTxns[0]) {
    const lastTime = new Date(priorTxns[0].created).getTime();
    const cooldownMs = 5 * 60 * 1000;
    const elapsed = Date.now() - lastTime;
    if (elapsed < cooldownMs) {
      const waitSec = Math.ceil((cooldownMs - elapsed) / 1000);
      return res.status(422).json({
        error: `Please wait ${waitSec}s before retrying.`,
        cooldownSeconds: waitSec,
      });
    }
  }

  const settings = await getSettingsRecord();
  const methods = await getPublicMethods(settings || {});
  if (!methods[paymentMethod] || !methods[paymentMethod].enabled) {
    return res.status(422).json({ error: 'Payment method is not available' });
  }

  // Re-take a stock hold for the retry. The original hold was released when
  // the first attempt failed, so availability is re-checked here — a retry can
  // legitimately fail if the item sold out in the meantime.
  await expireStaleReservations().catch(() => {});
  let reservationCode = order.stock_reservation_code || '';
  if (!order.stock_committed) {
    try {
      await reserveStock({
        items: Array.isArray(order.items) ? order.items : [],
        reservationCode: idempotencyKey,
        ownerId: req.user.id,
        source: 'retry',
      });
      reservationCode = idempotencyKey;
      await pb.collection('orders').update(order.id, { stock_reservation_code: reservationCode });
    } catch (err) {
      return res.status(err.status || 500).json({
        error: err.message,
        shortages: err.shortages || [],
        outOfStock: err.status === 409,
      });
    }
  }

  const txnId = generateTransactionId();
  const transaction = await pb.collection('payment_transactions').create({
    transaction_id: txnId,
    order: order.id,
    gateway: paymentMethod,
    amount_cents: order.total_cents,
    currency: order.currency,
    status: 'pending',
    idempotency_key: idempotencyKey,
    retry_count: attemptCount,
    last_retry_at: new Date().toISOString(),
    owner: req.user.id,
  });

  const provider = getProvider(paymentMethod);
  const publicBaseUrl = process.env.PUBLIC_BASE_URL || '';
  const returnUrl = `${publicBaseUrl}/payment/result?order=${order.id}&txn=${transaction.id}`;

  let providerResult;
  try {
    providerResult = await provider.createPayment({ order, transaction, returnUrl });
  } catch (err) {
    await pb.collection('payment_transactions').update(transaction.id, {
      status: 'failed',
      gateway_response: { error: err.message },
    });
    await pb.collection('orders').update(order.id, { payment_status: 'failed' });
    if (reservationCode && !order.stock_committed) {
      await releaseReservation(reservationCode, 'order_released').catch(() => {});
    }
    const failedOrder = await pb.collection('orders').getOne(order.id);
    return res.status(502).json({
      error: err.message,
      order: failedOrder,
      transaction: await pb.collection('payment_transactions').getOne(transaction.id),
    });
  }

  const updatedTxn = await pb.collection('payment_transactions').update(transaction.id, {
    status: providerResult.status,
    gateway_reference: providerResult.reference,
    gateway_response: providerResult.raw,
  });

  const orderPaymentStatus = paymentMethod === 'cod' ? 'pending' : providerResult.status;
  await pb.collection('orders').update(order.id, {
    payment_status: orderPaymentStatus,
    transaction_reference: providerResult.reference,
  });

  if (paymentMethod === 'cod' || providerResult.status === 'paid') {
    const placed = await pb.collection('orders').getOne(order.id);
    await applyStockForPaymentStatus(placed, 'paid').catch(() => {});
  }

  const finalOrder = await pb.collection('orders').getOne(order.id);
  res.json({ order: finalOrder, transaction: updatedTxn, redirectUrl: providerResult.redirectUrl });
});

// Auth — current status of a single transaction (owner or admin).
router.get('/transactions/:id/status', auth, async (req, res) => {
  const txn = await pb.collection('payment_transactions').getOne(req.params.id);
  if (txn.owner !== req.user.id && req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Forbidden' });
  }
  let order = null;
  try {
    order = await pb.collection('orders').getOne(txn.order);
  } catch (_) { order = null; }
  res.json({ transaction: txn, order });
});

// Auth — cancel a payment (customer) before it completes.
router.post('/transactions/:id/cancel', auth, async (req, res) => {
  const txn = await pb.collection('payment_transactions').getOne(req.params.id);
  if (txn.owner !== req.user.id && req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Forbidden' });
  }
  if (['paid', 'refunded', 'partially_refunded'].includes(txn.status)) {
    return res.status(422).json({ error: 'Cannot cancel a completed payment' });
  }
  const updated = await pb.collection('payment_transactions').update(txn.id, {
    status: 'cancelled',
  });
  try {
    const order = await pb.collection('orders').getOne(txn.order);
    if (!['paid', 'refunded', 'partially_refunded'].includes(order.payment_status)) {
      await pb.collection('orders').update(order.id, {
        payment_status: 'cancelled',
        order_status: 'cancelled',
      });
      await applyStockForPaymentStatus(order, 'cancelled').catch(() => {});
    }
  } catch (_) { /* order may already be cancelled */ }
  res.json({ transaction: updated });
});

// Auth — verify a transaction server-side after returning from a gateway.
router.post('/verify', auth, async (req, res) => {
  const { transactionId } = req.body;
  if (!transactionId) {
    return res.status(422).json({ error: 'transactionId is required' });
  }
  const txn = await pb.collection('payment_transactions').getOne(transactionId);
  if (txn.owner !== req.user.id && req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Forbidden' });
  }
  const order = await pb.collection('orders').getOne(txn.order);
  const provider = getProvider(txn.gateway);
  if (provider.verifyPayment) {
    const result = await provider.verifyPayment({ order, transaction: txn });
    if (result.status && result.status !== txn.status) {
      await pb.collection('payment_transactions').update(txn.id, {
        status: result.status,
        gateway_response: result.raw,
      });
      await pb.collection('orders').update(order.id, { payment_status: result.status });
      // Server-verified result — this is the only place a gateway payment is
      // allowed to move stock.
      const fresh = await pb.collection('orders').getOne(order.id);
      await applyStockForPaymentStatus(fresh, result.status).catch(() => {});
    }
  }
  const finalOrder = await pb.collection('orders').getOne(order.id);
  const finalTxn = await pb.collection('payment_transactions').getOne(txn.id);
  res.json({ order: finalOrder, transaction: finalTxn });
});

// Auth — list the current user's orders.
router.get('/orders', auth, async (req, res) => {
  const orders = await pb.collection('orders').getFullList({
    filter: pb.filter('owner = {:uid}', { uid: req.user.id }),
    sort: '-created',
  });
  res.json({ orders });
});

// Auth — fetch a single order (owner or admin).
router.get('/orders/:id', auth, async (req, res) => {
  const order = await pb.collection('orders').getOne(req.params.id);
  if (order.owner !== req.user.id && req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Forbidden' });
  }
  res.json({ order });
});

// Auth — invoice data for an order.
router.get('/invoice/:id', auth, async (req, res) => {
  const order = await pb.collection('orders').getOne(req.params.id);
  if (order.owner !== req.user.id && req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Forbidden' });
  }
  res.json({ order });
});

// ---- Webhooks (no auth — signature verified) ----

async function applyWebhookUpdate(reference, status, raw) {
  if (!reference) return;
  try {
    const txn = await pb.collection('payment_transactions').getFirstListItem(
      pb.filter('gateway_reference = {:ref}', { ref: reference }),
    );
    await pb.collection('payment_transactions').update(txn.id, {
      status,
      gateway_response: raw,
    });
    await pb.collection('orders').update(txn.order, { payment_status: status });
    const order = await pb.collection('orders').getOne(txn.order);
    await applyStockForPaymentStatus(order, status).catch(() => {});
  } catch {
    // unknown reference — ignore
  }
}

router.post('/webhooks/qi-card', async (req, res) => {
  const provider = getProvider('qi_card');
  const signature = req.headers['x-qi-signature'] || '';
  const raw = JSON.stringify(req.body);
  if (!provider.verifyWebhookSignature(raw, signature)) {
    return res.status(401).json({ error: 'Invalid signature' });
  }
  await applyWebhookUpdate(req.body.reference, req.body.status, req.body);
  res.json({ received: true });
});

router.post('/webhooks/paytabs', async (req, res) => {
  const provider = getProvider('paytabs');
  const signature = req.headers['x-paytabs-signature'] || '';
  const raw = JSON.stringify(req.body);
  if (!provider.verifyWebhookSignature(raw, signature)) {
    return res.status(401).json({ error: 'Invalid signature' });
  }
  await applyWebhookUpdate(req.body.tran_ref, req.body.payment_result?.response_status, req.body);
  res.json({ received: true });
});

// ---- Admin ----

router.get('/admin/stats', auth, requireAdmin, async (req, res) => {
  const orders = await pb.collection('orders').getFullList({ perPage: 500, sort: '-created' });
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

  let totalRevenue = 0;
  let todayRevenue = 0;
  let monthRevenue = 0;
  let successful = 0;
  let failed = 0;
  let pending = 0;
  let refunded = 0;
  let paidCount = 0;

  for (const o of orders) {
    const created = new Date(o.created);
    const amount = Number(o.total_cents) || 0;
    if (o.payment_status === 'paid') {
      totalRevenue += amount;
      successful += 1;
      paidCount += 1;
      if (created >= todayStart) todayRevenue += amount;
      if (created >= monthStart) monthRevenue += amount;
    } else if (o.payment_status === 'failed') {
      failed += 1;
    } else if (o.payment_status === 'pending' || o.payment_status === 'processing') {
      pending += 1;
    } else if (o.payment_status === 'refunded' || o.payment_status === 'partially_refunded') {
      refunded += 1;
    }
  }

  res.json({
    totalRevenue,
    todayRevenue,
    monthRevenue,
    successful,
    failed,
    pending,
    refunded,
    averageOrderValue: paidCount > 0 ? Math.round(totalRevenue / paidCount) : 0,
    totalOrders: orders.length,
  });
});

router.get('/admin/transactions', auth, requireAdmin, async (req, res) => {
  const { gateway, status, minAmount, maxAmount, customer, orderId } = req.query;
  const filters = [];
  if (gateway) filters.push(pb.filter('gateway = {:g}', { g: gateway }));
  if (status) filters.push(pb.filter('status = {:s}', { s: status }));
  if (minAmount) filters.push(`amount_cents >= ${parseInt(minAmount, 10) || 0}`);
  if (maxAmount) filters.push(`amount_cents <= ${parseInt(maxAmount, 10) || 0}`);

  const txns = await pb.collection('payment_transactions').getFullList({
    filter: filters.length ? filters.join(' && ') : undefined,
    sort: '-created',
    expand: 'order,owner',
  });

  let result = txns;
  if (customer) {
    const c = String(customer).toLowerCase();
    result = result.filter((t) => {
      const name = t.expand?.order?.customer_name || '';
      const email = t.expand?.order?.customer_email || '';
      return name.toLowerCase().includes(c) || email.toLowerCase().includes(c);
    });
  }
  if (orderId) {
    const o = String(orderId).toLowerCase();
    result = result.filter(
      (t) =>
        String(t.expand?.order?.order_number || '').toLowerCase().includes(o) ||
        String(t.expand?.order?.id || '') === String(orderId),
    );
  }

  res.json({ transactions: result });
});

router.get('/admin/settings', auth, requireAdmin, async (req, res) => {
  const settings = await getSettingsRecord();
  res.json({
    settings,
    gatewayStatus: {
      qi_card: { configured: isGatewayConfigured('qi_card') },
      paytabs: { configured: isGatewayConfigured('paytabs') },
    },
  });
});

router.put('/admin/settings', auth, requireAdmin, async (req, res) => {
  const settings = await getSettingsRecord();
  if (!settings) {
    return res.status(404).json({ error: 'Settings record not found' });
  }
  const b = req.body || {};
  const updated = await pb.collection('payment_settings').update(settings.id, {
    qi_card_enabled: !!b.qi_card_enabled,
    qi_card_mode: b.qi_card_mode === 'live' ? 'live' : 'test',
    paytabs_enabled: !!b.paytabs_enabled,
    paytabs_mode: b.paytabs_mode === 'live' ? 'live' : 'test',
    cod_enabled: !!b.cod_enabled,
    cod_min_order_cents: Number(b.cod_min_order_cents) || 0,
    cod_max_order_cents: Number(b.cod_max_order_cents) || 0,
    cod_fee_cents: Number(b.cod_fee_cents) || 0,
    cod_allowed_areas: Array.isArray(b.cod_allowed_areas) ? b.cod_allowed_areas : [],
    default_currency: b.default_currency || settings.default_currency || 'IQD',
    updated_by: req.user.id,
  });
  res.json({
    settings: updated,
    gatewayStatus: {
      qi_card: { configured: isGatewayConfigured('qi_card') },
      paytabs: { configured: isGatewayConfigured('paytabs') },
    },
  });
});

export default router;
