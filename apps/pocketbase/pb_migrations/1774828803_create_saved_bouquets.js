/// <reference path="../pb_data/types.d.ts" />

migrate(
  (app) => {
    const users = app.findCollectionByNameOrId("users");

    let collection;
    try {
      collection = app.findCollectionByNameOrId("saved_bouquets");
    } catch (_) {
      collection = new Collection({
        type: "base",
        name: "saved_bouquets",
        // Owner-only: only the user who saved a design can list/view/update/delete it.
        listRule: "@request.auth.id != '' && @request.auth.id = owner",
        viewRule: "@request.auth.id != '' && @request.auth.id = owner",
        createRule: "@request.auth.id != '' && @request.auth.id = @request.body.owner",
        updateRule: "@request.auth.id != '' && @request.auth.id = owner",
        deleteRule: "@request.auth.id != '' && @request.auth.id = owner",
        fields: [
          { name: "name", type: "text", required: true, max: 120 },
          {
            name: "design",
            type: "json",
            required: true,
            maxSize: 200000,
          },
          { name: "total_cents", type: "number", required: true, onlyInt: true },
          { name: "currency", type: "text", max: 8 },
          { name: "image_url", type: "url" },
          { name: "summary", type: "text", max: 600 },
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
        indexes: ["CREATE INDEX idx_saved_bouquets_owner ON saved_bouquets (owner)"],
      });
      app.save(collection);
    }
  },
  (app) => {
    try {
      const collection = app.findCollectionByNameOrId("saved_bouquets");
      app.delete(collection);
    } catch (e) {
      if (e.message.includes("no rows in result set")) return;
      throw e;
    }
  },
);
