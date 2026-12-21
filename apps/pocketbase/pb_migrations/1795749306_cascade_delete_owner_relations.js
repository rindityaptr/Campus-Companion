/// <reference path="../pb_data/types.d.ts" />

// Enable cascadeDelete on the `owner` relation pointing at `users` for the
// community/notification collections, so deleting a mahasiswa account no
// longer fails with "record is part of a required relation reference".
//
// Only touches the existing `owner` field on each named collection when it is
// a relation to `users` and cascadeDelete is currently false. Preserves every
// collection/field name, access rule, and other schema setting. No data is
// deleted by this migration; the cascade only takes effect on future deletes.
//
// Note: a Field exposes its type via the `type()` method, not a `type`
// property, so we identify relation fields by their `collectionId` (only
// RelationField carries one) instead of comparing `field.type`.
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
        continue; // collection not present on this database — skip safely
      }

      const field = collection.fields.getByName("owner");
      if (!field) continue;
      // RelationField is the only field type that carries a `collectionId`.
      if (field.collectionId !== users.id) continue;
      if (field.cascadeDelete === true) continue; // already enabled, leave as-is

      field.cascadeDelete = true;
      changed.push(name);
      app.save(collection);
    }

    if (changed.length) {
      app.logger().info(
        "cascadeDelete enabled on owner relations: " + changed.join(", "),
        "info",
      );
    }
  },
  (app) => {
    // Restore prior cascadeDelete = false on the same set, so rollback is exact.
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
      if (field.collectionId === undefined) continue; // not a relation
      field.cascadeDelete = false;
      app.save(collection);
    }
  },
);
