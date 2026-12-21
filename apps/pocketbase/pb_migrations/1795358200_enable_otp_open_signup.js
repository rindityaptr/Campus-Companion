/// <reference path="../pb_data/types.d.ts" />

// v2.1 authentication upgrade: enable OTP email codes for account activation
// and open self-registration for mahasiswa using a campus email, while keeping
// Admin Prodi as the only role that can create dosen/admin accounts. Role is
// locked to "mahasiswa" on public signup via the createRule; the strict
// @uhamka.ac.id domain check lives in the campus-signup hook.
migrate(
  (app) => {
    const users = app.findCollectionByNameOrId('users');

    // One-time, expiring (5 min) 6-digit email code for activation.
    users.otp.enabled = true;
    users.otp.duration = 300;
    users.otp.length = 6;

    // Public may self-register only as mahasiswa (role omitted or "mahasiswa").
    // Admin Prodi may still create any role. The campus-email domain is
    // enforced strictly server-side in pb_hooks/campus-signup.pb.js.
    users.createRule =
      "@request.auth.role = 'admin' || (@request.body.role:isset = false || @request.body.role = 'mahasiswa')";

    app.save(users);
  },
  (app) => {
    const users = app.findCollectionByNameOrId('users');
    users.otp.enabled = false;
    users.createRule = "@request.auth.role = 'admin'";
    app.save(users);
  },
);
