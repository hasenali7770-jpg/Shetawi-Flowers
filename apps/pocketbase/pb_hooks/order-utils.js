// Shared helpers for the order hooks.
//
// PocketBase executes each hook callback in its own isolated JS VM, so a
// function declared at the top of a *.pb.js file is not visible inside the
// callback. Helpers therefore live here and are pulled in with require()
// from within each callback.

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

// Appends one immutable row to the order's audit trail.
function statusHistoryEntry(orderId, field, oldStatus, newStatus, changedBy, label, reason, notes) {
  try {
    const col = $app.findCollectionByNameOrId("order_status_history");
    const rec = new Record(col);
    rec.set("order", orderId);
    rec.set("field", field);
    rec.set("old_status", oldStatus || "");
    rec.set("new_status", newStatus);
    if (changedBy) rec.set("changed_by", changedBy);
    rec.set("changed_by_label", label || "system");
    if (reason) rec.set("reason", reason);
    if (notes) rec.set("notes", notes);
    $app.save(rec);
  } catch (err) {
    $app.logger().error("status history save failed", "err", String(err));
  }
}

// Best-effort customer notification — never allowed to fail the order.
function sendOrderEmail(order, subject, html) {
  try {
    const email = order.getString("customer_email");
    if (!email) return;
    const message = new MailerMessage({
      from: { name: "Shetawi Flowers" },
      to: [{ address: email }],
      subject,
      html,
    });
    $app.newMailClient().send(message);
  } catch (err) {
    $app.logger().error("order email failed", "err", String(err));
  }
}

module.exports = { ORDER_STATUS_LABELS, statusHistoryEntry, sendOrderEmail };
