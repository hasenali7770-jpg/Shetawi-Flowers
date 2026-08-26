/// <reference path="../pb_data/types.d.ts" />

migrate(
  (app) => {
    // Add coupon_code to orders so the applied coupon is recorded on the order.
    const orders = app.findCollectionByNameOrId("orders");
    if (!orders.fields.getByName("coupon_code")) {
      orders.fields.add(new TextField({ name: "coupon_code", max: 40 }));
      app.save(orders);
    }

    const coupons = new Collection({
      type: "base",
      name: "coupons",
      // Coupons are validated server-side by the Express API (superuser client),
      // so they never need to be listable/viewable by the public.
      listRule: "@request.auth.id != '' && @request.auth.role = 'admin'",
      viewRule: "@request.auth.id != '' && @request.auth.role = 'admin'",
      createRule: "@request.auth.id != '' && @request.auth.role = 'admin'",
      updateRule: "@request.auth.id != '' && @request.auth.role = 'admin'",
      deleteRule: "@request.auth.id != '' && @request.auth.role = 'admin'",
      fields: [
        { name: "code", type: "text", required: true, max: 40 },
        { name: "description", type: "text", max: 200 },
        {
          name: "discount_type",
          type: "select",
          required: true,
          maxSelect: 1,
          values: ["percent", "fixed", "free_delivery"],
        },
        { name: "value", type: "number", onlyInt: true },
        { name: "min_order_cents", type: "number", onlyInt: true },
        { name: "max_uses", type: "number", onlyInt: true },
        { name: "uses", type: "number", onlyInt: true },
        { name: "active", type: "bool", required: true },
        { name: "expires_at", type: "date" },
        { name: "created", type: "autodate", onCreate: true, onUpdate: false },
        { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
      ],
      indexes: [
        "CREATE UNIQUE INDEX idx_coupons_code ON coupons (code)",
      ],
    });
    app.save(coupons);

    // Seed a few demo coupons so the checkout coupon field works end-to-end.
    const seed = [
      {
        code: "SHETAWI10",
        description: "10% off your order",
        discount_type: "percent",
        value: 10,
        active: true,
      },
      {
        code: "WELCOME15",
        description: "15% off for new customers",
        discount_type: "percent",
        value: 15,
        active: true,
      },
      {
        code: "FREESHIP",
        description: "Free Cash on Delivery fee",
        discount_type: "free_delivery",
        value: 0,
        active: true,
      },
      {
        code: "ROSE5000",
        description: "5,000 IQD off orders over 50,000 IQD",
        discount_type: "fixed",
        value: 5000,
        min_order_cents: 50000,
        active: true,
      },
    ];

    for (const c of seed) {
      let exists = [];
      try {
        exists = app.findRecordsByFilter("coupons", "code = {:code}", "", 1, 0, {
          code: c.code,
        });
      } catch (_) {
        exists = [];
      }
      if (!exists || exists.length === 0) {
        const rec = new Record(coupons);
        rec.set("code", c.code);
        rec.set("description", c.description || "");
        rec.set("discount_type", c.discount_type);
        rec.set("value", c.value || 0);
        rec.set("min_order_cents", c.min_order_cents || 0);
        rec.set("max_uses", c.max_uses || 0);
        rec.set("uses", 0);
        rec.set("active", c.active);
        if (c.expires_at) rec.set("expires_at", c.expires_at);
        app.save(rec);
      }
    }
  },
  (app) => {
    try {
      const orders = app.findCollectionByNameOrId("orders");
      if (orders.fields.getByName("coupon_code")) {
        orders.fields.removeByName("coupon_code");
        app.save(orders);
      }
    } catch (e) {}
    try {
      app.delete(app.findCollectionByNameOrId("coupons"));
    } catch (e) {}
  },
);
