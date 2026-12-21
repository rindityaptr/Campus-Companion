/// <reference path="../pb_data/types.d.ts" />

// Stores one-time 6-digit OTP codes for the Mahasiswa password reset flow.
// The collection is superuser-only (all rules null): the Node API route
// `/api/auth/student-reset` creates and verifies records through the superuser
// client, and the `student-reset-otp.pb.js` hook sends the code by email on
// create. Expiry (10 min), attempt cap, and single-use are enforced in the
// API route against this collection's fields.
migrate(
  (app) => {
    const collection = new Collection({
      type: 'base',
      name: 'student_resets',
      listRule: null,
      viewRule: null,
      createRule: null,
      updateRule: null,
      deleteRule: null,
      fields: [
        { name: 'email', type: 'text', required: true, max: 200 },
        { name: 'code', type: 'text', required: true, max: 10 },
        { name: 'expiresAt', type: 'date', required: true },
        { name: 'attempts', type: 'number' },
        { name: 'used', type: 'bool' },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: [
        'CREATE INDEX idx_student_resets_email ON student_resets (email)',
      ],
    });
    app.save(collection);
  },
  (app) => {
    const collection = app.findCollectionByNameOrId('student_resets');
    app.delete(collection);
  },
);
