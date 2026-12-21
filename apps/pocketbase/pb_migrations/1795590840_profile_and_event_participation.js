/// <reference path="../pb_data/types.d.ts" />

migrate((app) => {
  const users = app.findCollectionByNameOrId('users');
  users.fields.add(new TextField({name:'bio', max:1000}));
  users.fields.add(new TextField({name:'program_studi', max:150}));
  users.updateRule = "@request.auth.role = 'admin' || (id = @request.auth.id && @request.body.role:changed = false && @request.body.pa:changed = false && @request.body.nim:changed = false && @request.body.nidn:changed = false && @request.body.verified:changed = false)";
  app.save(users);
  for (const name of ['posts', 'replies']) {
    const records = app.findAllRecords(name);
    for (const record of records) {
      try {
        const author = app.findRecordById('users', record.getString('owner'));
        record.set('author_name', author.getString('name') || 'Pengguna');
        record.set('author_avatar', author.getString('avatar'));
        app.save(record);
      } catch (_) { /* Existing records without an account keep their current snapshot. */ }
    }
  }
  const posts = app.findCollectionByNameOrId('posts');
  const participation = new Collection({
    name:'event_participations', type:'base',
    listRule:"@request.auth.id != '' && owner = @request.auth.id",
    viewRule:"@request.auth.id != '' && owner = @request.auth.id",
    createRule:"@request.auth.id != '' && @request.body.owner = @request.auth.id",
    updateRule:null,
    deleteRule:"@request.auth.id != '' && owner = @request.auth.id",
    fields:[
      {name:'owner',type:'relation',collectionId:users.id,maxSelect:1,required:true,cascadeDelete:true},
      {name:'post',type:'relation',collectionId:posts.id,maxSelect:1,required:true,cascadeDelete:true},
      {name:'created',type:'autodate',onCreate:true},
      {name:'updated',type:'autodate',onCreate:true,onUpdate:true},
    ],
    indexes:['CREATE UNIQUE INDEX idx_event_participations_owner_post ON event_participations (owner, post)'],
  });
  app.save(participation);
}, (app) => {
  app.delete(app.findCollectionByNameOrId('event_participations'));
  const users = app.findCollectionByNameOrId('users');
  users.fields.removeByName('bio');
  users.fields.removeByName('program_studi');
  users.updateRule = "@request.auth.role = 'admin' || (id = @request.auth.id && @request.body.role:changed = false && @request.body.pa:changed = false)";
  app.save(users);
});
