/// <reference path="../pb_data/types.d.ts" />

// Logs every order_status / payment_status change to `order_status_history`
// and sends transactional email notifications on key order events.
// All email/notification work is wrapped in try/catch so a mailer failure
// can never abort the record operation.

function statusHistoryEntry(app, orderId, field, oldStatus, newStatus, changedBy, label, reason, notes) {
  try {
    const col = app.findCollectionByNameOrId("order_status_history");
    const rec = new Record(col);
    rec.set("order", orderId);
    rec.set("field", field);
    rec.set("old_status", oldStatus || "");
    rec.set("new_status", newStatus);
    if (changedBy) rec.set("changed_by", changedBy);
    rec.set("changed_by_label", label || "system");
    if (reason) rec.set("reason", reason);
    if (notes) rec.set("notes", notes);
    app.save(rec);
  } catch (err) {
    $app.logger().error("status history save failed", "err", String(err));
  }
}

function sendOrderEmail(app, order, subject, html) {
  const email = order.getString("customer_email");
  if (!email) return;
  try {
    const message = new MailerMessage({
      from: { name: "Shetawi Flowers" },
      to: [{ address: email }],
      subject,
      html,
    });
    $app.newMailClient().send(message);
  } catch (err) {
    $app.logger().error("order email failed", "to", email, "err", String(err));
  }
}

const ORDER_STATUS_LABELS = {
  new: "New Order",
  confirmed: "Confirmed",
  preparing: "Preparing",
  designing_bouquet: "Designing Bouquet",
  ready: "Ready",
  out_for_delivery: "Out for Delivery",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

// Track the previous status so the after-update hook can diff it.
// `record.originalCopy()` returns the pre-update snapshot (null for new records).
onRecordAfterUpdateSuccess((e) => {
  const order = e.record;
  const original = order.originalCopy ? order.originalCopy() : null;
  const prevOrderStatus = original ? original.getString("order_status") : "";
  const prevPaymentStatus = original ? original.getString("payment_status") : "";
  const newOrderStatus = order.getString("order_status");
  const newPaymentStatus = order.getString("payment_status");
  const auth = e.requestInfo.auth;
  const actorId = auth ? auth.id : "";
  const actorLabel = auth ? (auth.getString("name") || auth.getString("email") || "admin") : "system";

  if (newOrderStatus && newOrderStatus !== prevOrderStatus) {
    statusHistoryEntry($app, order.id, "order_status", prevOrderStatus, newOrderStatus, actorId, actorLabel, "", "");
    const label = ORDER_STATUS_LABELS[newOrderStatus] || newOrderStatus;
    sendOrderEmail(app, order, `Your Shetawi Flowers order is now: ${label}`,
      `<h2>Order ${order.getString("order_number")}</h2><p>Status updated to: <strong>${label}</strong></p>`);
  }

  if (newPaymentStatus && newPaymentStatus !== prevPaymentStatus) {
    statusHistoryEntry($app, order.id, "payment_status", prevPaymentStatus, newPaymentStatus, actorId, actorLabel, "", "");
    if (newPaymentStatus === "paid") {
      sendOrderEmail(app, order, `Payment confirmed — ${order.getString("order_number")}`,
        `<h2>Payment confirmed</h2><p>Thank you! We received your payment for order ${order.getString("order_number")}.</p>`);
    }
  }
}, "orders");

onRecordAfterCreateSuccess((e) => {
  const order = e.record;
  statusHistoryEntry($app, order.id, "order_status", "", order.getString("order_status"), order.get("owner") || "", "customer", "", "Order created");
  sendOrderEmail(app, order, `Order received — ${order.getString("order_number")}`,
    `<h2>Thank you for your order!</h2><p>Your order <strong>${order.getString("order_number")}</strong> has been received. We'll start preparing your flowers soon.</p>`);
}, "orders");
