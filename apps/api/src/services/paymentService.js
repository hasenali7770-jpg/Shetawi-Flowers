import { qiCardProvider } from './providers/qiCard.js';
import { payTabsProvider } from './providers/payTabs.js';
import { codProvider } from './providers/cod.js';

const PROVIDERS = {
  qi_card: qiCardProvider,
  paytabs: payTabsProvider,
  cod: codProvider,
};

export function getProvider(key) {
  return PROVIDERS[key] || null;
}

export function isGatewayConfigured(key) {
  const p = PROVIDERS[key];
  return p ? p.isConfigured() : false;
}

// Returns the sanitized, public-facing list of available payment methods.
// A gateway is only "enabled" when the admin toggled it on AND its env keys
// are configured. Customers never see unconfigured gateways.
export async function getPublicMethods(settings) {
  const s = settings || {};
  return {
    qi_card: {
      enabled: !!s.qi_card_enabled && qiCardProvider.isConfigured(),
      mode: s.qi_card_mode || 'test',
    },
    paytabs: {
      enabled: !!s.paytabs_enabled && payTabsProvider.isConfigured(),
      mode: s.paytabs_mode || 'test',
    },
    cod: {
      enabled: !!s.cod_enabled,
      minOrderCents: Number(s.cod_min_order_cents) || 0,
      maxOrderCents: Number(s.cod_max_order_cents) || 0,
      feeCents: Number(s.cod_fee_cents) || 0,
      allowedAreas: Array.isArray(s.cod_allowed_areas) ? s.cod_allowed_areas : [],
    },
  };
}

// Looks up a coupon by code (case-insensitive) and validates it against the
// current order. Returns the coupon record plus a computed discount, or throws
// with a user-facing reason when the coupon is invalid. Uses the superuser
// PocketBase client, so coupon records (admin-only rules) are readable here.
export async function resolveCoupon(pb, code, { subtotalCents, deliveryFeeCents }) {
  if (!code) return null;
  let rec = null;
  try {
    rec = await pb.collection('coupons').getFirstListItem(
      pb.filter('code = {:code}', { code: String(code).trim().toUpperCase() }),
    );
  } catch (_) {
    const err = new Error('Coupon code is not valid');
    err.status = 422;
    throw err;
  }

  if (!rec.get('active')) {
    const err = new Error('This coupon is no longer active');
    err.status = 422;
    throw err;
  }
  const expiresAt = rec.get('expires_at');
  if (expiresAt) {
    const exp = new Date(typeof expiresAt === 'string' ? expiresAt : expiresAt.iso || expiresAt);
    if (!Number.isNaN(exp.getTime()) && exp.getTime() < Date.now()) {
      const err = new Error('This coupon has expired');
      err.status = 422;
      throw err;
    }
  }
  const maxUses = Number(rec.get('max_uses')) || 0;
  const uses = Number(rec.get('uses')) || 0;
  if (maxUses > 0 && uses >= maxUses) {
    const err = new Error('This coupon has reached its usage limit');
    err.status = 422;
    throw err;
  }
  const minOrder = Number(rec.get('min_order_cents')) || 0;
  if (minOrder > 0 && subtotalCents < minOrder) {
    const err = new Error(`Coupon requires a minimum order of ${minOrder}`);
    err.status = 422;
    throw err;
  }

  const type = rec.get('discount_type');
  const value = Number(rec.get('value')) || 0;
  let discountCents = 0;
  if (type === 'percent') {
    discountCents = Math.round((subtotalCents * value) / 100);
  } else if (type === 'fixed') {
    discountCents = Math.min(value, subtotalCents);
  } else if (type === 'free_delivery') {
    discountCents = deliveryFeeCents;
  }

  return {
    record: rec,
    code: rec.get('code'),
    discount_type: type,
    value,
    discount_cents: discountCents,
    description: rec.get('description') || '',
  };
}

// Recomputes totals server-side from the submitted cart. The frontend sends
// line items with the unit prices it already fetched from the store catalog
// (the store API is origin-locked and cannot be called from the backend), but
// the backend — not the client — assembles the final total (subtotal + delivery
// + tax − discount). The client never sends a total. Custom bouquet items
// carry their own designer-set price.
export async function computeOrderTotals(items, paymentMethod, settings, couponCode, pb) {
  const s = settings || {};
  const currency = s.default_currency || 'IQD';
  let subtotal = 0;
  const enrichedItems = [];

  for (const item of items) {
    const qty = Math.max(1, parseInt(item.quantity, 10) || 1);
    if (item.custom) {
      const unit = parseInt(item.custom.priceInCents, 10) || 0;
      const lineTotal = unit * qty;
      subtotal += lineTotal;
      enrichedItems.push({
        title: item.custom.title || 'Custom Bouquet',
        description: item.custom.description || '',
        image: item.custom.image || null,
        unit_cents: unit,
        quantity: qty,
        total_cents: lineTotal,
        // The design is kept on the line so stock can be re-derived later
        // (payment retry, cancellation, restock) without the cart.
        design: item.custom.design || null,
        custom: true,
      });
    } else {
      const unit = parseInt(item.unit_cents, 10) || 0;
      if (unit <= 0) {
        throw new Error(`Missing price for ${item.title || item.variant_id || 'item'}`);
      }
      const lineTotal = unit * qty;
      subtotal += lineTotal;
      enrichedItems.push({
        title: item.title || 'Product',
        description: item.variant_title || '',
        image: item.image || null,
        unit_cents: unit,
        quantity: qty,
        total_cents: lineTotal,
        variant_id: item.variant_id,
        custom: false,
      });
    }
  }

  let deliveryFee = 0;
  if (paymentMethod === 'cod') {
    deliveryFee = Number(s.cod_fee_cents) || 0;
  }

  // Coupon discount is resolved server-side so the client can never set the
  // discount amount directly. percent/fixed apply to the subtotal;
  // free_delivery waives the COD fee.
  let discount = 0;
  let coupon = null;
  if (couponCode && pb) {
    coupon = await resolveCoupon(pb, couponCode, {
      subtotalCents: subtotal,
      deliveryFeeCents: deliveryFee,
    });
    discount = coupon ? coupon.discount_cents : 0;
  }
  // free_delivery coupon waives the delivery fee itself.
  if (coupon && coupon.discount_type === 'free_delivery') {
    deliveryFee = 0;
  }
  discount = Math.min(discount, subtotal + deliveryFee);

  const tax = 0; // reserved for future tax configuration
  const total = Math.max(0, subtotal + deliveryFee + tax - discount);

  return {
    items: enrichedItems,
    subtotal_cents: subtotal,
    delivery_fee_cents: deliveryFee,
    discount_cents: discount,
    tax_cents: tax,
    total_cents: total,
    currency,
    coupon: coupon
      ? {
          code: coupon.code,
          discount_type: coupon.discount_type,
          value: coupon.value,
          description: coupon.description,
        }
      : null,
  };
}

export function generateOrderNumber(existingCount) {
  const year = new Date().getFullYear();
  const seq = String((existingCount || 0) + 1).padStart(5, '0');
  return `SF-${year}-${seq}`;
}

export function generateTransactionId() {
  return `TXN-${Date.now()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
}

export function generateInvoiceNumber(orderNumber) {
  return orderNumber.replace('SF-', 'INV-');
}
