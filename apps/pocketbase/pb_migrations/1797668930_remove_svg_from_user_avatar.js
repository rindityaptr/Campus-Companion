/// <reference path="../pb_data/types.d.ts" />

migrate(
  (app) => {
    const users = app.findCollectionByNameOrId('users');
    const avatar = users.fields.getByName('avatar');
    // Only restrict future uploads; existing avatar records and files stay intact.
    avatar.mimeTypes = Array.from(avatar.mimeTypes).filter((mime) => mime !== 'image/svg+xml');
    app.save(users);
  },
  (app) => {
    const users = app.findCollectionByNameOrId('users');
    const avatar = users.fields.getByName('avatar');
    if (!Array.from(avatar.mimeTypes).includes('image/svg+xml')) {
      avatar.mimeTypes = [...Array.from(avatar.mimeTypes), 'image/svg+xml'];
    }
    app.save(users);
  },
);
