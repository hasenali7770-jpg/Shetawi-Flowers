/// <reference path="../pb_data/types.d.ts" />

// Inventory system — real, backend-authoritative stock for every sellable
// thing in the shop: finished bouquets, individual flower stems, gifts,
// add-ons, wrapping/ribbon and car-decoration packages.
//
// Collections created here:
//   inventory_items     — the stock master record (quantity / reserved / sold)
//   bouquet_recipes     — which components a bouquet consumes when sold
//   stock_reservations  — short-lived holds taken at checkout
//   inventory_history   — immutable audit log of every stock movement
migrate(
  (app) => {
    const users = app.findCollectionByNameOrId("users");
    let orders = null;
    try {
      orders = app.findCollectionByNameOrId("orders");
    } catch (_) {
      orders = null;
    }

    // ---------------------------------------------------------------
    // 1. inventory_items
    // ---------------------------------------------------------------
    let items;
    try {
      items = app.findCollectionByNameOrId("inventory_items");
    } catch (_) {
      items = new Collection({
        type: "base",
        name: "inventory_items",
        // Stock levels are public information (the storefront shows
        // "Only 3 left"), but only admins may write them.
        listRule: "",
        viewRule: "",
        createRule: "@request.auth.id != '' && @request.auth.role = 'admin'",
        updateRule: "@request.auth.id != '' && @request.auth.role = 'admin'",
        deleteRule: "@request.auth.id != '' && @request.auth.role = 'admin'",
        fields: [
          { name: "sku", type: "text", required: true, max: 60 },
          { name: "name", type: "text", required: true, max: 200 },
          { name: "name_ar", type: "text", max: 200 },
          { name: "name_ku", type: "text", max: 200 },
          {
            name: "item_type",
            type: "select",
            required: true,
            maxSelect: 1,
            values: [
              "bouquet",
              "flower",
              "gift",
              "add_on",
              "car_decoration",
              "wrapping",
              "ribbon",
            ],
          },
          { name: "category", type: "text", max: 80 },
          { name: "image_url", type: "text", max: 600 },
          // Links to the external store catalogue (Hostinger store) so a
          // storefront product can find its local stock record.
          { name: "external_product_id", type: "text", max: 80 },
          { name: "external_variant_id", type: "text", max: 80 },
          // Links to a Build-Your-Bouquet option id (e.g. "red_roses").
          { name: "option_key", type: "text", max: 80 },
          { name: "track_inventory", type: "bool" },
          { name: "quantity", type: "number", onlyInt: true },
          { name: "reserved", type: "number", onlyInt: true },
          { name: "sold", type: "number", onlyInt: true },
          { name: "returned", type: "number", onlyInt: true },
          { name: "low_stock_threshold", type: "number", onlyInt: true },
          { name: "max_per_order", type: "number", onlyInt: true },
          { name: "unit_price_cents", type: "number", onlyInt: true },
          { name: "is_active", type: "bool" },
          { name: "notes", type: "text", max: 600 },
          { name: "created", type: "autodate", onCreate: true, onUpdate: false },
          { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
        ],
        indexes: [
          "CREATE UNIQUE INDEX idx_inventory_items_sku ON inventory_items (sku)",
          "CREATE INDEX idx_inventory_items_variant ON inventory_items (external_variant_id)",
          "CREATE INDEX idx_inventory_items_option ON inventory_items (option_key)",
          "CREATE INDEX idx_inventory_items_type ON inventory_items (item_type)",
        ],
      });
      app.save(items);
    }

    // ---------------------------------------------------------------
    // 2. bouquet_recipes — a bouquet consumes N of each component
    // ---------------------------------------------------------------
    try {
      app.findCollectionByNameOrId("bouquet_recipes");
    } catch (_) {
      const recipes = new Collection({
        type: "base",
        name: "bouquet_recipes",
        listRule: "",
        viewRule: "",
        createRule: "@request.auth.id != '' && @request.auth.role = 'admin'",
        updateRule: "@request.auth.id != '' && @request.auth.role = 'admin'",
        deleteRule: "@request.auth.id != '' && @request.auth.role = 'admin'",
        fields: [
          {
            name: "bouquet",
            type: "relation",
            required: true,
            maxSelect: 1,
            collectionId: items.id,
            cascadeDelete: true,
          },
          {
            name: "component",
            type: "relation",
            required: true,
            maxSelect: 1,
            collectionId: items.id,
            cascadeDelete: true,
          },
          { name: "quantity", type: "number", required: true, onlyInt: true },
          { name: "is_active", type: "bool" },
          { name: "created", type: "autodate", onCreate: true, onUpdate: false },
          { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
        ],
        indexes: [
          "CREATE INDEX idx_bouquet_recipes_bouquet ON bouquet_recipes (bouquet)",
          "CREATE UNIQUE INDEX idx_bouquet_recipes_pair ON bouquet_recipes (bouquet, component)",
        ],
      });
      app.save(recipes);
    }

    // ---------------------------------------------------------------
    // 3. stock_reservations — temporary holds taken during checkout
    // ---------------------------------------------------------------
    try {
      app.findCollectionByNameOrId("stock_reservations");
    } catch (_) {
      const reservationFields = [
        { name: "reservation_code", type: "text", required: true, max: 160 },
        {
          name: "inventory_item",
          type: "relation",
          required: true,
          maxSelect: 1,
          collectionId: items.id,
          cascadeDelete: true,
        },
        { name: "quantity", type: "number", required: true, onlyInt: true },
        {
          name: "status",
          type: "select",
          required: true,
          maxSelect: 1,
          values: ["active", "committed", "released", "expired"],
        },
        { name: "expires_at", type: "date" },
        { name: "source", type: "text", max: 60 },
        { name: "order_number", type: "text", max: 40 },
        {
          name: "owner",
          type: "relation",
          maxSelect: 1,
          collectionId: users.id,
          cascadeDelete: false,
        },
        { name: "created", type: "autodate", onCreate: true, onUpdate: false },
        { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
      ];
      if (orders) {
        reservationFields.splice(6, 0, {
          name: "order",
          type: "relation",
          maxSelect: 1,
          collectionId: orders.id,
          cascadeDelete: false,
        });
      }
      const reservations = new Collection({
        type: "base",
        name: "stock_reservations",
        // Reservations are written by the API with the superuser client only.
        listRule: "@request.auth.id != '' && @request.auth.role = 'admin'",
        viewRule: "@request.auth.id != '' && @request.auth.role = 'admin'",
        createRule: null,
        updateRule: null,
        deleteRule: null,
        fields: reservationFields,
        indexes: [
          "CREATE INDEX idx_stock_reservations_code ON stock_reservations (reservation_code)",
          "CREATE INDEX idx_stock_reservations_status ON stock_reservations (status)",
          "CREATE INDEX idx_stock_reservations_item ON stock_reservations (inventory_item)",
        ],
      });
      app.save(reservations);
    }

    // ---------------------------------------------------------------
    // 4. inventory_history — immutable audit log
    // ---------------------------------------------------------------
    try {
      app.findCollectionByNameOrId("inventory_history");
    } catch (_) {
      const historyFields = [
        {
          name: "inventory_item",
          type: "relation",
          required: true,
          maxSelect: 1,
          collectionId: items.id,
          cascadeDelete: true,
        },
        { name: "change", type: "number", onlyInt: true },
        { name: "previous_quantity", type: "number", onlyInt: true },
        { name: "new_quantity", type: "number", onlyInt: true },
        { name: "previous_reserved", type: "number", onlyInt: true },
        { name: "new_reserved", type: "number", onlyInt: true },
        {
          name: "reason",
          type: "select",
          required: true,
          maxSelect: 1,
          values: [
            "manual_add",
            "manual_remove",
            "manual_set",
            "order_reserved",
            "order_released",
            "order_sold",
            "order_cancelled",
            "order_returned",
            "reservation_expired",
            "catalog_sync",
            "adjustment",
          ],
        },
        { name: "order_number", type: "text", max: 40 },
        { name: "reservation_code", type: "text", max: 160 },
        {
          name: "admin",
          type: "relation",
          maxSelect: 1,
          collectionId: users.id,
          cascadeDelete: false,
        },
        { name: "admin_label", type: "text", max: 120 },
        { name: "notes", type: "text", max: 600 },
        { name: "created", type: "autodate", onCreate: true, onUpdate: false },
      ];
      const history = new Collection({
        type: "base",
        name: "inventory_history",
        listRule: "@request.auth.id != '' && @request.auth.role = 'admin'",
        viewRule: "@request.auth.id != '' && @request.auth.role = 'admin'",
        createRule: null, // written by the API with the superuser client
        updateRule: null, // history entries are immutable
        deleteRule: null,
        fields: historyFields,
        indexes: [
          "CREATE INDEX idx_inventory_history_item ON inventory_history (inventory_item)",
          "CREATE INDEX idx_inventory_history_created ON inventory_history (created)",
        ],
      });
      app.save(history);
    }

    // ---------------------------------------------------------------
    // 4b. Link orders to the stock hold they consumed.
    // ---------------------------------------------------------------
    if (orders) {
      if (!orders.fields.getByName("stock_reservation_code")) {
        orders.fields.add(new TextField({ name: "stock_reservation_code", max: 160 }));
      }
      if (!orders.fields.getByName("stock_committed")) {
        orders.fields.add(new BoolField({ name: "stock_committed" }));
      }
      app.save(orders);
    }

    // ---------------------------------------------------------------
    // 5. Seed stock for the Build-Your-Bouquet catalogue so the builder
    //    is inventory-aware from the first run. Idempotent.
    // ---------------------------------------------------------------
    const seed = [
      // flowers (option_key matches src/data/bouquetOptions.js ids)
      { sku: "FLW-RED-ROSE", option_key: "red_roses", item_type: "flower", name: "Red Rose", name_ar: "وردة حمراء", name_ku: "گوڵی سوور", quantity: 200, low: 20, price: 1500 },
      { sku: "FLW-WHT-ROSE", option_key: "white_roses", item_type: "flower", name: "White Rose", name_ar: "وردة بيضاء", name_ku: "گوڵی سپی", quantity: 100, low: 20, price: 1500 },
      { sku: "FLW-PNK-ROSE", option_key: "pink_roses", item_type: "flower", name: "Pink Rose", name_ar: "وردة وردية", name_ku: "گوڵی پەمەیی", quantity: 100, low: 20, price: 1500 },
      { sku: "FLW-TULIP", option_key: "tulips", item_type: "flower", name: "Tulip", name_ar: "توليب", name_ku: "گوڵی تولیپ", quantity: 70, low: 15, price: 2000 },
      { sku: "FLW-PEONY", option_key: "peonies", item_type: "flower", name: "Peony", name_ar: "بيوني", name_ku: "پیۆنی", quantity: 60, low: 10, price: 3500 },
      { sku: "FLW-LILY", option_key: "lilies", item_type: "flower", name: "Lily", name_ar: "زنبق", name_ku: "زەنبەق", quantity: 60, low: 10, price: 2500 },
      { sku: "FLW-ORCHID", option_key: "orchids", item_type: "flower", name: "Orchid", name_ar: "أوركيد", name_ku: "ئۆرکید", quantity: 50, low: 10, price: 4000 },
      { sku: "FLW-CARNATION", option_key: "carnations", item_type: "flower", name: "Carnation", name_ar: "قرنفل", name_ku: "قەرەنفل", quantity: 120, low: 20, price: 1000 },
      { sku: "FLW-HYDRANGEA", option_key: "hydrangeas", item_type: "flower", name: "Hydrangea", name_ar: "هيدرانج", name_ku: "هایدرانجیا", quantity: 45, low: 10, price: 3000 },
      { sku: "FLW-BABYS-BREATH", option_key: "babys_breath", item_type: "flower", name: "Baby's Breath", name_ar: "نفس الطفل", name_ku: "هەناسەی منداڵ", quantity: 150, low: 20, price: 800 },
      { sku: "FLW-MIXED", option_key: "mixed", item_type: "flower", name: "Mixed Luxury Flowers", name_ar: "ورود فاخرة مشكّلة", name_ku: "گوڵی تێکەڵ", quantity: 120, low: 20, price: 2000 },
      // wrapping
      { sku: "WRP-SIMPLE", option_key: "simple_paper", item_type: "wrapping", name: "Simple Paper Wrapping", name_ar: "تغليف ورقي بسيط", name_ku: "پێچانی ساکار", quantity: 300, low: 30, price: 2000 },
      { sku: "WRP-LUXURY", option_key: "luxury_wrapping", item_type: "wrapping", name: "Luxury Wrapping", name_ar: "تغليف فاخر", name_ku: "پێچانی لوکس", quantity: 200, low: 25, price: 8000 },
      { sku: "WRP-TRANSPARENT-BOX", option_key: "transparent_box", item_type: "wrapping", name: "Transparent Box", name_ar: "صندوق شفاف", name_ku: "سندوقی ڕوون", quantity: 80, low: 10, price: 12000 },
      { sku: "WRP-PREMIUM-BOX", option_key: "premium_box", item_type: "wrapping", name: "Premium Box", name_ar: "صندوق بريميوم", name_ku: "سندوقی پرێمیۆم", quantity: 60, low: 10, price: 20000 },
      { sku: "WRP-CUSTOM", option_key: "custom_design", item_type: "wrapping", name: "Custom Design Wrapping", name_ar: "تغليف بتصميم خاص", name_ku: "پێچانی تایبەت", quantity: 40, low: 8, price: 25000 },
      // ribbons
      { sku: "RBN-SILK", option_key: "silk", item_type: "ribbon", name: "Silk Ribbon", name_ar: "شريط حرير", name_ku: "ڕیبۆنی ئاوریشم", quantity: 150, low: 20, price: 3000 },
      { sku: "RBN-SATIN", option_key: "satin", item_type: "ribbon", name: "Satin Ribbon", name_ar: "شريط ساتان", name_ku: "ڕیبۆنی ساتین", quantity: 150, low: 20, price: 2500 },
      { sku: "RBN-LUXURY", option_key: "luxury", item_type: "ribbon", name: "Luxury Ribbon", name_ar: "شريط فاخر", name_ku: "ڕیبۆنی لوکس", quantity: 80, low: 10, price: 6000 },
      // add-ons / gifts
      { sku: "ADD-CHOCOLATE", option_key: "chocolate", item_type: "add_on", name: "Chocolate Box", name_ar: "علبة شوكولاتة", name_ku: "سندوقی چکلێت", quantity: 60, low: 10, price: 15000 },
      { sku: "ADD-PERFUME", option_key: "perfume", item_type: "add_on", name: "Perfume", name_ar: "عطر", name_ku: "بۆن", quantity: 30, low: 5, price: 35000 },
      { sku: "ADD-TEDDY", option_key: "teddy", item_type: "add_on", name: "Teddy Bear", name_ar: "دبدوب", name_ku: "ورچی یاری", quantity: 40, low: 8, price: 12000 },
      { sku: "ADD-BALLOONS", option_key: "balloons", item_type: "add_on", name: "Balloons", name_ar: "بالونات", name_ku: "بادکێش", quantity: 100, low: 15, price: 8000 },
      { sku: "ADD-CANDLES", option_key: "candles", item_type: "add_on", name: "Candles", name_ar: "شموع", name_ku: "مۆم", quantity: 80, low: 10, price: 10000 },
      { sku: "ADD-CUSTOM-GIFT", option_key: "custom_gift", item_type: "add_on", name: "Custom Gift", name_ar: "هدية خاصة", name_ku: "دیاری تایبەت", quantity: 25, low: 5, price: 20000 },
      { sku: "ADD-GREETING-CARD", option_key: "greeting_card", item_type: "add_on", name: "Greeting Card", name_ar: "بطاقة تهنئة", name_ku: "کارتی پیرۆزبایی", quantity: 200, low: 25, price: 2000 },
    ];

    for (const s of seed) {
      let exists = [];
      try {
        exists = app.findRecordsByFilter("inventory_items", "sku = {:sku}", "", 1, 0, { sku: s.sku });
      } catch (_) {
        exists = [];
      }
      if (exists && exists.length > 0) continue;
      const rec = new Record(items);
      rec.set("sku", s.sku);
      rec.set("name", s.name);
      rec.set("name_ar", s.name_ar || "");
      rec.set("name_ku", s.name_ku || "");
      rec.set("item_type", s.item_type);
      rec.set("category", s.item_type);
      rec.set("option_key", s.option_key || "");
      rec.set("track_inventory", true);
      rec.set("quantity", s.quantity);
      rec.set("reserved", 0);
      rec.set("sold", 0);
      rec.set("returned", 0);
      rec.set("low_stock_threshold", s.low);
      rec.set("max_per_order", 0);
      rec.set("unit_price_cents", s.price || 0);
      rec.set("is_active", true);
      app.save(rec);
    }
  },
  (app) => {
    try {
      const orders = app.findCollectionByNameOrId("orders");
      if (orders.fields.getByName("stock_reservation_code")) orders.fields.removeByName("stock_reservation_code");
      if (orders.fields.getByName("stock_committed")) orders.fields.removeByName("stock_committed");
      app.save(orders);
    } catch (e) {
      /* orders already gone */
    }

    for (const name of [
      "inventory_history",
      "stock_reservations",
      "bouquet_recipes",
      "inventory_items",
    ]) {
      try {
        app.delete(app.findCollectionByNameOrId(name));
      } catch (e) {
        /* already gone */
      }
    }
  },
);
