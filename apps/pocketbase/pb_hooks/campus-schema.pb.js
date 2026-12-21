/// <reference path="../pb_data/types.d.ts" />

// Menambahkan kolom database baru secara otomatis saat server menyala
// (pengganti file di folder pb_migrations). Aman dijalankan berulang kali:
// kolom hanya ditambahkan kalau belum ada.
//   - posts.event_link      : link form pendaftaran event
//   - notifications.link    : tujuan saat notifikasi diklik
onBootstrap((e) => {
  e.next();

  const ensureTextField = (collectionName, fieldName, max) => {
    try {
      const collection = e.app.findCollectionByNameOrId(collectionName);
      if (!collection.fields.getByName(fieldName)) {
        collection.fields.add(new TextField({ name: fieldName, max: max }));
        e.app.save(collection);
      }
    } catch (err) {
      e.app.logger().error('Gagal menambah kolom', 'collection', collectionName, 'field', fieldName, 'error', String(err));
    }
  };

  ensureTextField('posts', 'event_link', 500);
  ensureTextField('notifications', 'link', 300);
});