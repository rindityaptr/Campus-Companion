/// <reference path="../pb_data/types.d.ts" />

migrate(
  (app) => {
    const users = app.findCollectionByNameOrId('users');
    if (!users.fields.getByName('bidang_keahlian')) {
      users.fields.add(new TextField({ name: 'bidang_keahlian', required: false, max: 255 }));
      app.save(users);
    }
  },
  (app) => {
    const users = app.findCollectionByNameOrId('users');
    users.fields.removeByName('bidang_keahlian');
    app.save(users);
  },
);
