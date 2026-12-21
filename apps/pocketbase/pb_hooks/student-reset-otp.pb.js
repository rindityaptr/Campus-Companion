/// <reference path="../pb_data/types.d.ts" />

// Send synchronously after INSERT so delivery failure reaches the create
// request. After-success hooks cannot reliably fail the original request.
// The code stays on the private record and in the email, never in errors/logs.
onRecordCreate((e) => {
  e.next();

  const email = e.record.get('email');
  const code = e.record.get('code');

  const message = new MailerMessage({
    from: { name: 'Campus Companion' },
    to: [{ address: email }],
    subject: 'Kode reset password Campus Companion',
    html:
      '<div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;color:#243047">' +
      '<h2 style="color:#253e6b">Reset password mahasiswa</h2>' +
      '<p>Gunakan kode berikut untuk mengatur ulang kata sandi akun mahasiswa Anda:</p>' +
      '<p style="font-size:28px;font-weight:700;letter-spacing:6px;color:#2c6de6;background:#edf3ff;display:inline-block;padding:12px 18px;border-radius:8px">' +
      code +
      '</p>' +
      '<p>Kode ini berlaku 10 menit dan hanya dapat digunakan satu kali. Jika Anda tidak merasa memintanya, abaikan email ini.</p>' +
      '<hr style="border:0;border-top:1px solid #e8edf4;margin:20px 0"/>' +
      '<p style="font-size:11px;color:#8a93a4">Campus Companion — Program Studi Sistem dan Teknologi Informasi, FTII, UHAMKA</p>' +
      '</div>',
  });

  try {
    $app.newMailClient().send(message);
  } catch {
    // This transient marker is not a schema field or persisted data. The
    // enclosing request hook uses it even if record cleanup itself fails.
    e.record.set('otp_delivery_failed', true);
    try {
      e.app.delete(e.record);
    } finally {
      const normalized = String(email || '').trim().toLowerCase();
      $app.store().remove('campus:otp-request:' + $security.sha256(normalized));
    }
    throw new Error('Email OTP gagal dikirim. Coba lagi.');
  }
}, 'student_resets');
