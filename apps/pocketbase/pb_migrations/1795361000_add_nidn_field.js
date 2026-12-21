/// <reference path="../pb_data/types.d.ts" />

// Adds the NIDN identifier field so Dosen PA sign in with NIDN + password
// (mirroring the mahasiswa NIM login). NIDN is set by Admin Prodi when
// creating a Dosen PA account; it is not privileged, so it stays writable
// by the account owner and admin without extra locking.
migrate(
  (app) => {
    const users = app.findCollectionByNameOrId('users');
    users.fields.add(new TextField({ name: 'nidn', max: 40 }));
    app.save(users);
  },
  (app) => {
    const users = app.findCollectionByNameOrId('users');
    users.fields.removeByName('nidn');
    app.save(users);
  },
);
