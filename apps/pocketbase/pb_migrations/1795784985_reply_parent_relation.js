/// <reference path="../pb_data/types.d.ts" />

migrate((app) => {
  const replies = app.findCollectionByNameOrId('replies');
  if (!replies.fields.getByName('parent_reply')) {
    replies.fields.add(new RelationField({ name: 'parent_reply', collectionId: replies.id, maxSelect: 1, cascadeDelete: false }));
    app.save(replies);
  }
}, (app) => {
  const replies = app.findCollectionByNameOrId('replies');
  replies.fields.removeByName('parent_reply');
  app.save(replies);
});
