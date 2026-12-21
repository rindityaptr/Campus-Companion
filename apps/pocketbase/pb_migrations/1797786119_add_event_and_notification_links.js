/// <reference path="../pb_data/types.d.ts" />

migrate((app) => {
  const posts = app.findCollectionByNameOrId('posts');
  if (!posts.fields.getByName('event_link')) {
    posts.fields.add(new TextField({ name: 'event_link', max: 500 }));
    app.save(posts);
  }

  const notifications = app.findCollectionByNameOrId('notifications');
  if (!notifications.fields.getByName('link')) {
    notifications.fields.add(new TextField({ name: 'link', max: 300 }));
    app.save(notifications);
  }
}, (_app) => {
  // Kolom dan data dipertahankan saat rollback, sesuai permintaan.
});
