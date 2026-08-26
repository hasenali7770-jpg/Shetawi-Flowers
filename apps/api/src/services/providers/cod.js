// Cash on Delivery — no external gateway required.
// Availability, fee and area restrictions are driven by payment_settings.
export const codProvider = {
  key: 'cod',
  isConfigured() {
    return true;
  },
  async createPayment({ order }) {
    return {
      // Payment is collected on delivery, so the transaction stays pending
      // until the order is delivered and cash is collected.
      status: 'pending',
      reference: `COD-${order.order_number}`,
      redirectUrl: null,
      raw: { method: 'cod', note: 'Pay with cash on delivery' },
    };
  },
  async verifyPayment({ transaction }) {
    return { status: transaction.status, raw: null };
  },
  verifyWebhookSignature() {
    return true;
  },
};
