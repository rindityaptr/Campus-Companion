/// <reference path="../pb_data/types.d.ts" />

migrate((app) => {
  const reports = app.findCollectionByNameOrId('post_reports');
  const replies = app.findCollectionByNameOrId('replies');
  reports.fields.add(new RelationField({
    name: 'reply',
    required: false,
    maxSelect: 1,
    minSelect: 0,
    collectionId: replies.id,
    cascadeDelete: true,
  }));
  app.save(reports);
}, (app) => {
  const reports = app.findCollectionByNameOrId('post_reports');
  reports.fields.removeByName('reply');
  app.save(reports);
});
