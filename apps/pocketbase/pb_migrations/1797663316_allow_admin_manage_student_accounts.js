/// <reference path="../pb_data/types.d.ts" />

migrate((app) => {
  const users = app.findCollectionByNameOrId('users');
  users.manageRule = "@request.auth.role = 'admin' && (role = 'dosen' || role = 'mahasiswa')";
  app.save(users);
}, (app) => {
  const users = app.findCollectionByNameOrId('users');
  users.manageRule = "@request.auth.role = 'admin' && role = 'dosen'";
  app.save(users);
});
