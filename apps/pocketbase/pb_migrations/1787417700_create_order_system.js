/// <reference path="../pb_data/types.d.ts" />

migrate(
  (app) => {
    const users = app.findCollectionByNameOrId("users");
    const orders = app.findCollectionByNameOrId("orders");
    const txns = app.findCollectionByNameOrId("payment_transactions");

    // 1. Extend `orders` with admin notes + estimated delivery time.
    if (!orders.fields.getByName("notes_from_admin")) {
      orders.fields.add(new TextField({ name: "notes_from_admin", max: 1000 }));
    }
    if (!orders.fields.getByName("estimated_delivery_time")) {
      orders.fields.add(new TextField({ name: "estimated_delivery_time", max: 60 }));
    }
    app.save(orders);

    // 2. Extend `payment_transactions` with retry tracking.
    if (!txns.fields.getByName("retry_count")) {
      txns.fields.add(new NumberField({ name: "retry_count", onlyInt: true }));
    }
    if (!txns.fields.getByName("last_retry_at")) {
      txns.fields.add(new DateField({ name: "last_retry_at" }));
    }
    app.save(txns);

    // 3. delivery_zones collection — admin-managed catalogue of delivery areas.
    let zones;
    try {
      zones = app.findCollectionByNameOrId("delivery_zones");
    } catch (_) {
      zones = new Collection({
        type: "base",
        name: "delivery_zones",
        listRule: "", // public read — customers need to pick a zone at checkout
        viewRule: "",
        createRule: "@request.auth.id != '' && @request.auth.role = 'admin'",
        updateRule: "@request.auth.id != '' && @request.auth.role = 'admin'",
        deleteRule: "@request.auth.id != '' && @request.auth.role = 'admin'",
        fields: [
          { name: "zone_name", type: "text", required: true, max: 120 },
          { name: "zone_code", type: "text", required: true, max: 40 },
          { name: "delivery_fee_cents", type: "number", onlyInt: true },
          { name: "estimated_delivery_hours", type: "number", onlyInt: true },
          { name: "min_order_cents", type: "number", onlyInt: true },
          { name: "max_order_cents", type: "number", onlyInt: true },
          { name: "is_active", type: "bool" },
          { name: "cod_enabled", type: "bool" },
          { name: "cod_max_amount_cents", type: "number", onlyInt: true },
          { name: "cod_min_amount_cents", type: "number", onlyInt: true },
          { name: "cod_fee_cents", type: "number", onlyInt: true },
          { name: "created", type: "autodate", onCreate: true, onUpdate: false },
          { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
        ],
        indexes: [
          "CREATE UNIQUE INDEX idx_delivery_zones_code ON delivery_zones (zone_code)",
        ],
      });
      app.save(zones);
    }

    // Seed default delivery zones (idempotent).
    const seedZones = [
      { zone_name: "Baghdad", zone_code: "BAG", delivery_fee_cents: 5000, estimated_delivery_hours: 24, cod_enabled: true, cod_max_amount_cents: 500000 },
      { zone_name: "Erbil", zone_code: "EBL", delivery_fee_cents: 4000, estimated_delivery_hours: 24, cod_enabled: true, cod_max_amount_cents: 500000 },
      { zone_name: "Basra", zone_code: "BSR", delivery_fee_cents: 6000, estimated_delivery_hours: 48, cod_enabled: true, cod_max_amount_cents: 300000 },
      { zone_name: "Mosul", zone_code: "MOS", delivery_fee_cents: 6000, estimated_delivery_hours: 48, cod_enabled: true, cod_max_amount_cents: 300000 },
      { zone_name: "Najaf", zone_code: "NJF", delivery_fee_cents: 5500, estimated_delivery_hours: 36, cod_enabled: true, cod_max_amount_cents: 300000 },
      { zone_name: "Karbala", zone_code: "KBL", delivery_fee_cents: 5500, estimated_delivery_hours: 36, cod_enabled: true, cod_max_amount_cents: 300000 },
      { zone_name: "Kirkuk", zone_code: "KRK", delivery_fee_cents: 5500, estimated_delivery_hours: 36, cod_enabled: true, cod_max_amount_cents: 300000 },
      { zone_name: "Sulaymaniyah", zone_code: "SUL", delivery_fee_cents: 4500, estimated_delivery_hours: 24, cod_enabled: true, cod_max_amount_cents: 400000 },
    ];
    for (const z of seedZones) {
      let exists = [];
      try {
        exists = app.findRecordsByFilter("delivery_zones", "zone_code = {:code}", "", 1, 0, { code: z.zone_code });
      } catch (_) { exists = []; }
      if (!exists || exists.length === 0) {
        const rec = new Record(zones);
        rec.set("zone_name", z.zone_name);
        rec.set("zone_code", z.zone_code);
        rec.set("delivery_fee_cents", z.delivery_fee_cents || 0);
        rec.set("estimated_delivery_hours", z.estimated_delivery_hours || 0);
        rec.set("min_order_cents", 0);
        rec.set("max_order_cents", 0);
        rec.set("is_active", true);
        rec.set("cod_enabled", z.cod_enabled !== false);
        rec.set("cod_max_amount_cents", z.cod_max_amount_cents || 0);
        rec.set("cod_min_amount_cents", 0);
        rec.set("cod_fee_cents", 0);
        app.save(rec);
      }
    }

    // 4. order_items collection — one row per line item, linked to its order.
    let orderItems;
    try {
      orderItems = app.findCollectionByNameOrId("order_items");
    } catch (_) {
      orderItems = new Collection({
        type: "base",
        name: "order_items",
        listRule: "@request.auth.id != '' && (@request.auth.id = order.owner || @request.auth.role = 'admin')",
        viewRule: "@request.auth.id != '' && (@request.auth.id = order.owner || @request.auth.role = 'admin')",
        createRule: "@request.auth.id != ''",
        updateRule: "@request.auth.id != '' && @request.auth.role = 'admin'",
        deleteRule: "@request.auth.id != '' && @request.auth.role = 'admin'",
        fields: [
          {
            name: "order",
            type: "relation",
            required: true,
            maxSelect: 1,
            collectionId: orders.id,
            cascadeDelete: true,
          },
          { name: "product_id", type: "text", max: 60 },
          { name: "product_name", type: "text", required: true, max: 200 },
          {
            name: "product_type",
            type: "select",
            maxSelect: 1,
            values: ["bouquet", "custom_bouquet", "add_on", "gift"],
          },
          { name: "quantity", type: "number", required: true, onlyInt: true },
          { name: "unit_price_cents", type: "number", required: true, onlyInt: true },
          { name: "total_price_cents", type: "number", required: true, onlyInt: true },
          { name: "image_url", type: "url" },
          { name: "customization_data", type: "json", maxSize: 200000 },
          { name: "created", type: "autodate", onCreate: true, onUpdate: false },
          { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
        ],
        indexes: [
          "CREATE INDEX idx_order_items_order ON order_items (order)",
        ],
      });
      app.save(orderItems);
    }

    // 5. order_status_history collection — audit log of every status change.
    let history;
    try {
      history = app.findCollectionByNameOrId("order_status_history");
    } catch (_) {
      history = new Collection({
        type: "base",
        name: "order_status_history",
        listRule: "@request.auth.id != '' && (@request.auth.id = order.owner || @request.auth.role = 'admin')",
        viewRule: "@request.auth.id != '' && (@request.auth.id = order.owner || @request.auth.role = 'admin')",
        createRule: "@request.auth.id != ''",
        updateRule: null, // history entries are immutable
        deleteRule: "@request.auth.id != '' && @request.auth.role = 'admin'",
        fields: [
          {
            name: "order",
            type: "relation",
            required: true,
            maxSelect: 1,
            collectionId: orders.id,
            cascadeDelete: true,
          },
          {
            name: "field",
            type: "select",
            required: true,
            maxSelect: 1,
            values: ["order_status", "payment_status"],
          },
          { name: "old_status", type: "text", max: 40 },
          { name: "new_status", type: "text", required: true, max: 40 },
          {
            name: "changed_by",
            type: "relation",
            maxSelect: 1,
            collectionId: users.id,
          },
          { name: "changed_by_label", type: "text", max: 80 },
          { name: "reason", type: "text", max: 300 },
          { name: "notes", type: "text", max: 600 },
          { name: "created", type: "autodate", onCreate: true, onUpdate: false },
        ],
        indexes: [
          "CREATE INDEX idx_order_status_history_order ON order_status_history (order)",
        ],
      });
      app.save(history);
    }
  },
  (app) => {
    try { app.delete(app.findCollectionByNameOrId("order_status_history")); } catch (e) {}
    try { app.delete(app.findCollectionByNameOrId("order_items")); } catch (e) {}
    try { app.delete(app.findCollectionByNameOrId("delivery_zones")); } catch (e) {}
    try {
      const orders = app.findCollectionByNameOrId("orders");
      if (orders.fields.getByName("notes_from_admin")) orders.fields.removeByName("notes_from_admin");
      if (orders.fields.getByName("estimated_delivery_time")) orders.fields.removeByName("estimated_delivery_time");
      app.save(orders);
    } catch (e) {}
    try {
      const txns = app.findCollectionByNameOrId("payment_transactions");
      if (txns.fields.getByName("retry_count")) txns.fields.removeByName("retry_count");
      if (txns.fields.getByName("last_retry_at")) txns.fields.removeByName("last_retry_at");
      app.save(txns);
    } catch (e) {}
  },
);
