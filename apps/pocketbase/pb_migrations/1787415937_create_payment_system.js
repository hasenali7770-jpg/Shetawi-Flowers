/// <reference path="../pb_data/types.d.ts" />

migrate(
  (app) => {
    // 1. Add `role` field to users and lock down role escalation.
    const users = app.findCollectionByNameOrId("users");
    if (!users.fields.getByName("role")) {
      users.fields.add(
        new SelectField({
          name: "role",
          required: false,
          maxSelect: 1,
          values: ["customer", "admin"],
        }),
      );
    }
    // Anyone may sign up, but cannot set the `role` field themselves.
    users.createRule = "@request.body.role:isset = false";
    // A user may edit their own profile, but cannot change `role` unless
    // they are already an admin.
    users.updateRule =
      "id = @request.auth.id && (@request.body.role:isset = false || @request.auth.role = 'admin')";
    app.save(users);

    // 2. orders collection
    const orders = new Collection({
      type: "base",
      name: "orders",
      listRule:
        "@request.auth.id != '' && (@request.auth.id = owner || @request.auth.role = 'admin')",
      viewRule:
        "@request.auth.id != '' && (@request.auth.id = owner || @request.auth.role = 'admin')",
      createRule: "@request.auth.id != ''",
      updateRule: "@request.auth.id != '' && @request.auth.role = 'admin'",
      deleteRule: "@request.auth.id != '' && @request.auth.role = 'admin'",
      fields: [
        { name: "order_number", type: "text", required: true, max: 30 },
        { name: "customer_name", type: "text", required: true, max: 120 },
        { name: "customer_email", type: "email" },
        { name: "customer_phone", type: "text", required: true, max: 30 },
        { name: "delivery_address", type: "text", required: true, max: 500 },
        { name: "delivery_city", type: "text", max: 80 },
        { name: "delivery_area", type: "text", max: 80 },
        { name: "delivery_date", type: "date" },
        { name: "delivery_time", type: "text", max: 40 },
        { name: "delivery_notes", type: "text", max: 600 },
        { name: "items", type: "json", required: true, maxSize: 500000 },
        { name: "subtotal_cents", type: "number", required: true, onlyInt: true },
        { name: "delivery_fee_cents", type: "number", onlyInt: true },
        { name: "discount_cents", type: "number", onlyInt: true },
        { name: "tax_cents", type: "number", onlyInt: true },
        { name: "total_cents", type: "number", required: true, onlyInt: true },
        { name: "currency", type: "text", max: 8 },
        {
          name: "payment_method",
          type: "select",
          maxSelect: 1,
          values: ["qi_card", "paytabs", "cod"],
        },
        {
          name: "payment_status",
          type: "select",
          required: true,
          maxSelect: 1,
          values: [
            "pending",
            "processing",
            "paid",
            "failed",
            "cancelled",
            "refunded",
            "partially_refunded",
            "expired",
          ],
        },
        {
          name: "order_status",
          type: "select",
          required: true,
          maxSelect: 1,
          values: [
            "new",
            "confirmed",
            "preparing",
            "designing_bouquet",
            "ready",
            "out_for_delivery",
            "delivered",
            "cancelled",
          ],
        },
        { name: "transaction_reference", type: "text", max: 120 },
        { name: "invoice_number", type: "text", max: 30 },
        {
          name: "owner",
          type: "relation",
          required: true,
          maxSelect: 1,
          collectionId: users.id,
          cascadeDelete: true,
        },
        { name: "created", type: "autodate", onCreate: true, onUpdate: false },
        { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
      ],
      indexes: [
        "CREATE UNIQUE INDEX idx_orders_order_number ON orders (order_number)",
        "CREATE INDEX idx_orders_owner ON orders (owner)",
        "CREATE INDEX idx_orders_payment_status ON orders (payment_status)",
      ],
    });
    app.save(orders);

    // 3. payment_transactions collection
    const txns = new Collection({
      type: "base",
      name: "payment_transactions",
      listRule:
        "@request.auth.id != '' && (@request.auth.id = owner || @request.auth.role = 'admin')",
      viewRule:
        "@request.auth.id != '' && (@request.auth.id = owner || @request.auth.role = 'admin')",
      createRule: "@request.auth.id != ''",
      updateRule: "@request.auth.id != '' && @request.auth.role = 'admin'",
      deleteRule: "@request.auth.id != '' && @request.auth.role = 'admin'",
      fields: [
        { name: "transaction_id", type: "text", required: true, max: 60 },
        {
          name: "order",
          type: "relation",
          required: true,
          maxSelect: 1,
          collectionId: orders.id,
          cascadeDelete: true,
        },
        {
          name: "gateway",
          type: "select",
          required: true,
          maxSelect: 1,
          values: ["qi_card", "paytabs", "cod"],
        },
        { name: "amount_cents", type: "number", required: true, onlyInt: true },
        { name: "currency", type: "text", max: 8 },
        {
          name: "status",
          type: "select",
          required: true,
          maxSelect: 1,
          values: [
            "pending",
            "processing",
            "paid",
            "failed",
            "cancelled",
            "refunded",
            "partially_refunded",
            "expired",
          ],
        },
        { name: "gateway_reference", type: "text", max: 200 },
        { name: "gateway_response", type: "json", maxSize: 200000 },
        { name: "idempotency_key", type: "text", required: true, max: 120 },
        {
          name: "owner",
          type: "relation",
          required: true,
          maxSelect: 1,
          collectionId: users.id,
          cascadeDelete: true,
        },
        { name: "created", type: "autodate", onCreate: true, onUpdate: false },
        { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
      ],
      indexes: [
        "CREATE UNIQUE INDEX idx_txns_transaction_id ON payment_transactions (transaction_id)",
        "CREATE UNIQUE INDEX idx_txns_idempotency_key ON payment_transactions (idempotency_key)",
        "CREATE INDEX idx_txns_order ON payment_transactions (order)",
        "CREATE INDEX idx_txns_status ON payment_transactions (status)",
      ],
    });
    app.save(txns);

    // 4. payment_settings collection (single admin-managed record)
    const settings = new Collection({
      type: "base",
      name: "payment_settings",
      listRule: "@request.auth.id != '' && @request.auth.role = 'admin'",
      viewRule: "@request.auth.id != '' && @request.auth.role = 'admin'",
      createRule: "@request.auth.id != '' && @request.auth.role = 'admin'",
      updateRule: "@request.auth.id != '' && @request.auth.role = 'admin'",
      deleteRule: null,
      fields: [
        { name: "qi_card_enabled", type: "bool" },
        { name: "qi_card_mode", type: "select", maxSelect: 1, values: ["test", "live"] },
        { name: "paytabs_enabled", type: "bool" },
        { name: "paytabs_mode", type: "select", maxSelect: 1, values: ["test", "live"] },
        { name: "cod_enabled", type: "bool" },
        { name: "cod_min_order_cents", type: "number", onlyInt: true },
        { name: "cod_max_order_cents", type: "number", onlyInt: true },
        { name: "cod_fee_cents", type: "number", onlyInt: true },
        { name: "cod_allowed_areas", type: "json", maxSize: 50000 },
        { name: "default_currency", type: "text", max: 8 },
        {
          name: "updated_by",
          type: "relation",
          maxSelect: 1,
          collectionId: users.id,
        },
        { name: "created", type: "autodate", onCreate: true, onUpdate: false },
        { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
      ],
    });
    app.save(settings);

    // Seed default settings record (idempotent)
    let existingSettings = [];
    try {
      existingSettings = app.findRecordsByFilter(
        "payment_settings",
        "id != ''",
        "",
        1,
        0,
      );
    } catch (_) {
      existingSettings = [];
    }
    if (!existingSettings || existingSettings.length === 0) {
      const rec = new Record(settings);
      rec.set("qi_card_enabled", false);
      rec.set("qi_card_mode", "test");
      rec.set("paytabs_enabled", false);
      rec.set("paytabs_mode", "test");
      rec.set("cod_enabled", true);
      rec.set("cod_min_order_cents", 0);
      rec.set("cod_max_order_cents", 0);
      rec.set("cod_fee_cents", 0);
      rec.set("cod_allowed_areas", [
        "Baghdad",
        "Erbil",
        "Basra",
        "Mosul",
        "Najaf",
        "Karbala",
        "Kirkuk",
        "Sulaymaniyah",
      ]);
      rec.set("default_currency", "IQD");
      app.save(rec);
    }

    // 5. Seed an initial admin account so the admin dashboard is reachable.
    //    Rules are bypassed in migrations, so role can be set directly.
    let adminExists = false;
    try {
      app.findFirstRecordByData(
        "users",
        "email",
        "admin@shetawiflowers.com",
      );
      adminExists = true;
    } catch (_) {
      adminExists = false;
    }
    if (!adminExists) {
      const admin = new Record(users);
      admin.set("email", "admin@shetawiflowers.com");
      admin.set("password", "Shetawi@Admin2026");
      admin.set("passwordConfirm", "Shetawi@Admin2026");
      admin.set("name", "Shetawi Admin");
      admin.set("role", "admin");
      admin.set("verified", true);
      app.save(admin);
    }
  },
  (app) => {
    try {
      app.delete(app.findCollectionByNameOrId("payment_settings"));
    } catch (e) {}
    try {
      app.delete(app.findCollectionByNameOrId("payment_transactions"));
    } catch (e) {}
    try {
      app.delete(app.findCollectionByNameOrId("orders"));
    } catch (e) {}
    try {
      const users = app.findCollectionByNameOrId("users");
      users.fields.removeByName("role");
      users.createRule = "";
      users.updateRule = "id = @request.auth.id";
      app.save(users);
    } catch (e) {}
  },
);
