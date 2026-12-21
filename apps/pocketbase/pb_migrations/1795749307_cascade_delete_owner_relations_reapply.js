/// <reference path="../pb_data/types.d.ts" />

// Re-applies the cascadeDelete enablement from 1795749306.
//
// 1795749306 was already recorded as applied on existing preview databases
// while it still contained a guard bug that skipped every collection, so it
// changed nothing there. This migration is idempotent: it only sets
// cascadeDelete = true on an existing `owner` relation to `users` that does
// not already have it, on the same five collections. On databases where
// 1795749306 already did the work (e.g. production), every field is skipped.
migrate(
  (app) => {
    const users = app.findCollectionByNameOrId("users");
    const targets = ["evidence", "posts", "replies", "post_reports", "notifications"];
    const changed = [];

    for (const name of targets) {
      let collection;
      try {
        collection = app.findCollectionByNameOrId(name);
      } catch (_) {
        continue;
      }
      const field = collection.fields.getByName("owner");
      if (!field) continue;
      if (field.collectionId !== users.id) continue; // only RelationField carries collectionId
      if (field.cascadeDelete === true) continue;

      field.cascadeDelete = true;
      changed.push(name);
      app.save(collection);
    }

    if (changed.length) {
      app.logger().info(
        "cascadeDelete re-applied on owner relations: " + changed.join(", "),
        "info",
      );
    }
  },
  (app) => {
    const targets = ["evidence", "posts", "replies", "post_reports", "notifications"];
    for (const name of targets) {
      let collection;
      try {
        collection = app.findCollectionByNameOrId(name);
      } catch (_) {
        continue;
      }
      const field = collection.fields.getByName("owner");
      if (!field) continue;
      if (field.collectionId === undefined) continue;
      field.cascadeDelete = false;
      app.save(collection);
    }
  },
);
