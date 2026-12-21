/// <reference path="../pb_data/types.d.ts" />

migrate((app) => {
  const users = app.findCollectionByNameOrId('users');

  // Only Admin Prodi can create accounts. Students and lecturers no longer
  // self-register; they are created by the admin and activate by setting their
  // password through the invitation (password-reset) link.
  users.createRule = "@request.auth.role = 'admin'";
  app.save(users);

  // Seed a bootstrap Admin Prodi account so the role-separated flows are
  // reachable. The owner changes this email to their real address in the
  // Horizons Data tab, then sets a password via the login "Lupa kata sandi?"
  // link. Password is random and never appears in code or chat.
  try {
    app.findAuthRecordByEmail('users', 'admin@campus-companion.local');
  } catch (_) {
    const admin = new Record(users);
    admin.set('id', $security.sha256('users:admin-bootstrap').substring(0, 15));
    admin.setEmail('admin@campus-companion.local');
    admin.setPassword($security.randomString(32));
    admin.set('name', 'Admin Prodi');
    admin.set('role', 'admin');
    admin.set('verified', true);
    app.save(admin);
  }
}, (app) => {
  const users = app.findCollectionByNameOrId('users');
  users.createRule =
    "(@request.body.role = 'mahasiswa' && @request.body.pa:isset = false) || @request.auth.role = 'admin'";
  app.save(users);
  try {
    const admin = app.findAuthRecordByEmail('users', 'admin@campus-companion.local');
    app.delete(admin);
  } catch (_) {
    /* already gone */
  }
});
