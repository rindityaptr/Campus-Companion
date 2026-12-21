/// <reference path="../pb_data/types.d.ts" />

migrate((app) => {
  const users = app.findCollectionByNameOrId('users');
  users.fields.add(new BoolField({name:'disabled'}));
  users.updateRule = "@request.auth.role = 'admin' || (id = @request.auth.id && @request.body.role:changed = false && @request.body.pa:changed = false && @request.body.nim:changed = false && @request.body.nidn:changed = false && @request.body.verified:changed = false && @request.body.disabled:changed = false)";
  users.authRule = 'disabled = false';
  users.manageRule = "@request.auth.role = 'admin' && role = 'dosen'";
  app.save(users);

  const knowledge = app.findCollectionByNameOrId('knowledge');
  knowledge.fields.add(new BoolField({name:'inactive'}));
  knowledge.fields.add(new TextField({name:'category',max:100}));
  knowledge.fields.add(new TextField({name:'keywords',max:500}));
  knowledge.listRule = "@request.auth.id != '' && (@request.auth.role = 'admin' || inactive = false)";
  knowledge.viewRule = knowledge.listRule;
  app.save(knowledge);

  const posts = app.findCollectionByNameOrId('posts');
  posts.fields.add(new BoolField({name:'moderation_hidden'}));
  posts.listRule = "@request.auth.id != '' && (@request.auth.role = 'admin' || moderation_hidden = false)";
  posts.viewRule = posts.listRule;
  posts.updateRule = "(@request.auth.role = 'admin' || (owner = @request.auth.id && @request.body.moderation_hidden:changed = false)) && @request.body.owner:changed = false";
  app.save(posts);

  const replies = app.findCollectionByNameOrId('replies');
  replies.listRule = "@request.auth.id != '' && (@request.auth.role = 'admin' || post.moderation_hidden = false)";
  replies.viewRule = replies.listRule;
  app.save(replies);

  const reports = app.findCollectionByNameOrId('post_reports');
  reports.fields.add(new TextField({name:'status',max:20}));
  reports.fields.add(new TextField({name:'resolution',max:500}));
  reports.fields.add(new TextField({name:'moderator',max:15}));
  reports.updateRule = "@request.auth.role = 'admin'";
  reports.deleteRule = null;
  app.save(reports);

  const history = new Collection({
    name:'pa_assignment_history',type:'base',
    listRule:"@request.auth.role = 'admin'",viewRule:"@request.auth.role = 'admin'",
    createRule:null,updateRule:null,deleteRule:null,
    fields:[
      {name:'student_id',type:'text',required:true,max:15},
      {name:'student_name',type:'text',max:255},
      {name:'previous_pa',type:'text',max:15},
      {name:'new_pa',type:'text',max:15},
      {name:'actor',type:'text',max:15},
      {name:'created',type:'autodate',onCreate:true},
      {name:'updated',type:'autodate',onCreate:true,onUpdate:true},
    ],
  });
  app.save(history);
}, (app) => {
  app.delete(app.findCollectionByNameOrId('pa_assignment_history'));
  const reports=app.findCollectionByNameOrId('post_reports');
  for (const field of ['status','resolution','moderator']) reports.fields.removeByName(field);
  reports.updateRule=null;reports.deleteRule="@request.auth.role = 'admin'";app.save(reports);
  const replies=app.findCollectionByNameOrId('replies');
  replies.listRule="@request.auth.id != ''";replies.viewRule=replies.listRule;
  replies.createRule="@request.body.owner = @request.auth.id && @request.auth.id != ''";app.save(replies);
  const posts=app.findCollectionByNameOrId('posts');
  posts.listRule="@request.auth.id != ''";posts.viewRule=posts.listRule;
  posts.updateRule="(@request.auth.role = 'admin' || owner = @request.auth.id) && @request.body.owner:changed = false";
  posts.fields.removeByName('moderation_hidden');app.save(posts);
  const knowledge=app.findCollectionByNameOrId('knowledge');
  knowledge.listRule="@request.auth.id != ''";knowledge.viewRule=knowledge.listRule;
  for (const field of ['inactive','category','keywords']) knowledge.fields.removeByName(field);
  app.save(knowledge);
  const users=app.findCollectionByNameOrId('users');
  users.updateRule="@request.auth.role = 'admin' || (id = @request.auth.id && @request.body.role:changed = false && @request.body.pa:changed = false && @request.body.nim:changed = false && @request.body.nidn:changed = false && @request.body.verified:changed = false)";
  users.authRule=null;users.manageRule=null;users.fields.removeByName('disabled');app.save(users);
});
