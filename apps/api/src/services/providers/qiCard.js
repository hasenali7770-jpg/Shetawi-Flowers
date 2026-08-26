import { isIntegrationConfigured } from '../../utils/integrationConfig.js';
import crypto from 'node:crypto';

// Qi Card — primary Iraqi payment gateway.
// All credentials come from environment variables only. No fake keys.
// Required env: QI_CARD_API_KEY, QI_CARD_SECRET_KEY, QI_CARD_MERCHANT_ID,
// QI_CARD_API_URL, QI_CARD_WEBHOOK_SECRET
export const qiCardProvider = {
  key: 'qi_card',
  isConfigured() {
    return isIntegrationConfigured(
      'QI_CARD_API_KEY',
      'QI_CARD_SECRET_KEY',
      'QI_CARD_MERCHANT_ID',
      'QI_CARD_API_URL',
    );
  },
  async createPayment({ order, transaction, returnUrl }) {
    if (!this.isConfigured()) {
      const err = new Error('Qi Card gateway is not configured');
      err.code = 'NOT_CONFIGURED';
      throw err;
    }
    const apiUrl = process.env.QI_CARD_API_URL.replace(/\/$/, '');
    const res = await fetch(`${apiUrl}/v1/payments`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-API-Key': process.env.QI_CARD_API_KEY,
        'X-Secret-Key': process.env.QI_CARD_SECRET_KEY,
        'X-Merchant-Id': process.env.QI_CARD_MERCHANT_ID,
      },
      body: JSON.stringify({
        merchant_id: process.env.QI_CARD_MERCHANT_ID,
        amount: transaction.amount_cents,
        currency: order.currency || 'IQD',
        reference: order.order_number,
        callback_url: returnUrl,
        return_url: returnUrl,
      }),
    });
    if (!res.ok) {
      throw new Error(
        `qi card createPayment failed: ${res.status} ${res.statusText}`,
      );
    }
    const data = await res.json();
    return {
      status: 'processing',
      reference: data.reference || data.id || transaction.transaction_id,
      redirectUrl: data.redirect_url || data.checkout_url || null,
      raw: data,
    };
  },
  async verifyPayment({ transaction }) {
    if (!this.isConfigured()) {
      return { status: transaction.status, raw: null };
    }
    const apiUrl = process.env.QI_CARD_API_URL.replace(/\/$/, '');
    const res = await fetch(
      `${apiUrl}/v1/payments/${transaction.gateway_reference}`,
      {
        headers: {
          'X-API-Key': process.env.QI_CARD_API_KEY,
          'X-Secret-Key': process.env.QI_CARD_SECRET_KEY,
          'X-Merchant-Id': process.env.QI_CARD_MERCHANT_ID,
        },
      },
    );
    if (!res.ok) {
      throw new Error(
        `qi card verify failed: ${res.status} ${res.statusText}`,
      );
    }
    const data = await res.json();
    const mapped = mapGatewayStatus(data.status);
    return { status: mapped, raw: data };
  },
  verifyWebhookSignature(rawBody, signature) {
    const secret = process.env.QI_CARD_WEBHOOK_SECRET;
    if (!secret || !signature) return false;
    const expected = crypto
      .createHmac('sha256', secret)
      .update(rawBody)
      .digest('hex');
    try {
      return crypto.timingSafeEqual(
        Buffer.from(expected),
        Buffer.from(String(signature)),
      );
    } catch {
      return false;
    }
  },
};

function mapGatewayStatus(raw) {
  const s = String(raw || '').toLowerCase();
  if (['paid', 'succeeded', 'success', 'completed', 'captured'].includes(s))
    return 'paid';
  if (['failed', 'declined', 'error'].includes(s)) return 'failed';
  if (['cancelled', 'canceled'].includes(s)) return 'cancelled';
  if (['refunded'].includes(s)) return 'refunded';
  if (['partial', 'partially_refunded'].includes(s))
    return 'partially_refunded';
  if (['expired', 'timeout'].includes(s)) return 'expired';
  if (['pending', 'processing', 'initiated'].includes(s)) return 'processing';
  return 'pending';
}

export { mapGatewayStatus };
