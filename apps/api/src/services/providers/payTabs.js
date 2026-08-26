import { isIntegrationConfigured } from '../../utils/integrationConfig.js';
import { mapGatewayStatus } from './qiCard.js';
import crypto from 'node:crypto';

// PayTabs — international payment gateway.
// Required env: PAYTABS_PROFILE_ID, PAYTABS_SERVER_KEY, PAYTABS_REGION,
// PAYTABS_WEBHOOK_SECRET
const REGION_HOSTS = {
  global: 'https://secure.paytabs.com',
  are: 'https://secure.paytabs.sa',
  egypt: 'https://secure-egypt.paytabs.com',
  oman: 'https://secure-oman.paytabs.com',
  jordan: 'https://secure-jordan.paytabs.com',
  kuwait: 'https://secure-kuwait.paytabs.com',
  bahrain: 'https://secure-bahrain.paytabs.com',
};

export const payTabsProvider = {
  key: 'paytabs',
  isConfigured() {
    return isIntegrationConfigured(
      'PAYTABS_PROFILE_ID',
      'PAYTABS_SERVER_KEY',
      'PAYTABS_REGION',
    );
  },
  host() {
    const region = (process.env.PAYTABS_REGION || 'global').toLowerCase();
    return REGION_HOSTS[region] || REGION_HOSTS.global;
  },
  async createPayment({ order, transaction, returnUrl }) {
    if (!this.isConfigured()) {
      const err = new Error('PayTabs gateway is not configured');
      err.code = 'NOT_CONFIGURED';
      throw err;
    }
    const res = await fetch(`${this.host()}/payment/request`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `key=${process.env.PAYTABS_SERVER_KEY}`,
      },
      body: JSON.stringify({
        profile_id: process.env.PAYTABS_PROFILE_ID,
        tran_type: 'sale',
        tran_class: 'ecom',
        cart_id: order.order_number,
        cart_description: `Shetawi Flowers order ${order.order_number}`,
        cart_currency: order.currency || 'IQD',
        cart_amount: (transaction.amount_cents / 100).toFixed(2),
        callback: returnUrl,
        return: returnUrl,
      }),
    });
    if (!res.ok) {
      throw new Error(
        `paytabs createPayment failed: ${res.status} ${res.statusText}`,
      );
    }
    const data = await res.json();
    return {
      status: 'processing',
      reference: data.tran_ref || transaction.transaction_id,
      redirectUrl: data.redirect_url || null,
      raw: data,
    };
  },
  async verifyPayment({ transaction }) {
    if (!this.isConfigured()) {
      return { status: transaction.status, raw: null };
    }
    const res = await fetch(`${this.host()}/payment/query`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `key=${process.env.PAYTABS_SERVER_KEY}`,
      },
      body: JSON.stringify({
        profile_id: process.env.PAYTABS_PROFILE_ID,
        tran_ref: transaction.gateway_reference,
      }),
    });
    if (!res.ok) {
      throw new Error(
        `paytabs verify failed: ${res.status} ${res.statusText}`,
      );
    }
    const data = await res.json();
    return { status: mapGatewayStatus(data.payment_result?.response_status), raw: data };
  },
  verifyWebhookSignature(rawBody, signature) {
    const secret = process.env.PAYTABS_WEBHOOK_SECRET;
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
