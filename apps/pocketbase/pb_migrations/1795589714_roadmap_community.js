/// <reference path="../pb_data/types.d.ts" />

migrate((app) => {
  const posts = app.findCollectionByNameOrId('posts');
  posts.fields.add(new TextField({name:'kind',max:20}));
  posts.fields.add(new TextField({name:'title',max:200}));
  posts.fields.add(new TextField({name:'event_date',max:10}));
  posts.fields.add(new TextField({name:'event_time',max:100}));
  posts.fields.add(new TextField({name:'event_location',max:200}));
  posts.fields.add(new TextField({name:'author_avatar',max:255}));
  posts.fields.add(new FileField({name:'image',maxSelect:1,maxSize:5242880,mimeTypes:['image/jpeg','image/png','image/gif','image/webp'],protected:true}));
  posts.updateRule = "(@request.auth.role = 'admin' || owner = @request.auth.id) && @request.body.owner:changed = false";
  app.save(posts);

  const replies = app.findCollectionByNameOrId('replies');
  replies.fields.add(new TextField({name:'author_avatar',max:255}));
  replies.updateRule = "owner = @request.auth.id && @request.body.owner:changed = false && @request.body.post:changed = false";
  app.save(replies);

  // Existing names may have been supplied by a browser: derive them from the linked account.
  for (const collectionName of ['posts','replies']) {
    const records = app.findAllRecords(collectionName);
    for (const record of records) {
      try {
        const author = app.findRecordById('users', record.getString('owner'));
        record.set('author_name', author.getString('name') || 'Pengguna');
        record.set('author_avatar', author.getString('avatar'));
        app.save(record);
      } catch (_) { /* A removed account is shown as Pengguna. */
        record.set('author_name', 'Pengguna');
        record.set('author_avatar', '');
        app.save(record);
      }
    }
  }

  const users = app.findCollectionByNameOrId('users');
  const reports = new Collection({
    name:'post_reports', type:'base',
    listRule:"@request.auth.role = 'admin'", viewRule:"@request.auth.role = 'admin'",
    createRule:"@request.auth.id != '' && @request.body.owner = @request.auth.id",
    updateRule:null, deleteRule:"@request.auth.role = 'admin'",
    fields:[
      {name:'owner',type:'relation',collectionId:users.id,maxSelect:1,required:true},
      {name:'post',type:'relation',collectionId:posts.id,maxSelect:1,required:true,cascadeDelete:true},
      {name:'reason',type:'text',required:true,max:1000},
      {name:'created',type:'autodate',onCreate:true},
      {name:'updated',type:'autodate',onCreate:true,onUpdate:true},
    ],
  });
  app.save(reports);

  const evidence = app.findCollectionByNameOrId('evidence');
  evidence.updateRule = "@request.auth.role = 'admin' || (@request.auth.role = 'dosen' && owner.pa = @request.auth.id && @request.body.owner:changed = false && @request.body.requirement:changed = false) || (owner = @request.auth.id && @request.auth.role = 'mahasiswa' && @request.body.owner:changed = false && @request.body.requirement:changed = false)";
  app.save(evidence);
}, (app) => {
  app.delete(app.findCollectionByNameOrId('post_reports'));
  const posts = app.findCollectionByNameOrId('posts');
  for (const name of ['kind','title','event_date','event_time','event_location','author_avatar','image']) posts.fields.removeByName(name);
  posts.updateRule = "owner = @request.auth.id || @request.auth.role = 'admin'";
  app.save(posts);
  const replies = app.findCollectionByNameOrId('replies');
  replies.fields.removeByName('author_avatar');
  replies.updateRule = "owner = @request.auth.id";
  app.save(replies);
  const evidence = app.findCollectionByNameOrId('evidence');
  evidence.updateRule = "@request.auth.role = 'admin' || (@request.auth.role = 'dosen' && owner.pa = @request.auth.id) || (owner = @request.auth.id && @request.auth.role = 'mahasiswa')";
  app.save(evidence);
});
