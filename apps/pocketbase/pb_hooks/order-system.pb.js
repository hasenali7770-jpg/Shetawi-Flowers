/// <reference path="../pb_data/types.d.ts" />

// Logs every order_status / payment_status change to `order_status_history`
// and sends transactional email notifications on key order events.
//
// PocketBase runs each hook callback in its own isolated JS VM, so helpers
// cannot be shared through the outer scope — they are pulled in with
// require() inside each callback instead. Every callback body is also wrapped
// in try/catch so a logging or mailer failure can never abort the record
// operation that triggered it.

onRecordAfterUpdateSuccess((e) => {
  try {
    const { ORDER_STATUS_LABELS, statusHistoryEntry, sendOrderEmail } = require(`${__hooks}/order-utils.js`);
    const order = e.record;
    // `record.originalCopy()` returns the pre-update snapshot.
    const original = order.originalCopy ? order.originalCopy() : null;
    const prevOrderStatus = original ? original.getString("order_status") : "";
    const prevPaymentStatus = original ? original.getString("payment_status") : "";
    const newOrderStatus = order.getString("order_status");
    const newPaymentStatus = order.getString("payment_status");
    const auth = e.requestInfo ? e.requestInfo().auth : null;
    const actorId = auth ? auth.id : "";
    const actorLabel = auth
      ? (auth.getString("name") || auth.getString("email") || "admin")
      : "system";

    if (newOrderStatus && newOrderStatus !== prevOrderStatus) {
      statusHistoryEntry(order.id, "order_status", prevOrderStatus, newOrderStatus, actorId, actorLabel, "", "");
      const label = ORDER_STATUS_LABELS[newOrderStatus] || newOrderStatus;
      sendOrderEmail(
        order,
        "Your Shetawi Flowers order is now: " + label,
        "<h2>Order " + order.getString("order_number") + "</h2><p>Status updated to: <strong>" + label + "</strong></p>",
      );
    }

    if (newPaymentStatus && newPaymentStatus !== prevPaymentStatus) {
      statusHistoryEntry(order.id, "payment_status", prevPaymentStatus, newPaymentStatus, actorId, actorLabel, "", "");
      if (newPaymentStatus === "paid") {
        sendOrderEmail(
          order,
          "Payment confirmed — " + order.getString("order_number"),
          "<h2>Payment confirmed</h2><p>Thank you! We received your payment for order " + order.getString("order_number") + ".</p>",
        );
      }
    }
  } catch (err) {
    $app.logger().error("order update hook failed", "err", String(err));
  }
}, "orders");

onRecordAfterCreateSuccess((e) => {
  try {
    const { statusHistoryEntry, sendOrderEmail } = require(`${__hooks}/order-utils.js`);
    const order = e.record;
    statusHistoryEntry(
      order.id,
      "order_status",
      "",
      order.getString("order_status"),
      order.get("owner") || "",
      "customer",
      "",
      "Order created",
    );
    sendOrderEmail(
      order,
      "Order received — " + order.getString("order_number"),
      "<h2>Thank you for your order!</h2><p>Your order <strong>" + order.getString("order_number") + "</strong> has been received. We'll start preparing your flowers soon.</p>",
    );
  } catch (err) {
    $app.logger().error("order create hook failed", "err", String(err));
  }
}, "orders");
