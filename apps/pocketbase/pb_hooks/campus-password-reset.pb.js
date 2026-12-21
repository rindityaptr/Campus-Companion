/// <reference path="../pb_data/types.d.ts" />

// Redirect password-reset emails for Mahasiswa and Dosen to the Campus Companion
// reset page, carrying the official PocketBase reset token and the user's role.
// Admin accounts keep PocketBase's default reset email/link untouched.
//
// This hook is scoped to the password-reset mailer event ONLY — it does not
// touch verification, invitation or OTP emails, and it does not alter the
// Admin account invitation flow.
onMailerRecordPasswordResetSend((e) => {
  const role = e.record.getString('role');

  // Only reshape the email for student and lecturer accounts. Admin (and any
  // other role) keeps the default PocketBase reset link/flow.
  if (role !== 'mahasiswa' && role !== 'dosen') {
    e.next();
    return;
  }

  const token = e.meta.token || '';
  if (!token) {
    e.next();
    return;
  }

  // The reset link must point at the Campus Companion FRONTEND route
  // (/reset-password), which is served at the production domain root — NOT at
  // PocketBase's appURL, which in production is the reverse-proxy origin
  // (https://campuscompanion.online/hcgi/platform) and would produce a 404.
  // Hardcode the confirmed production frontend origin so the link is always
  // https://campuscompanion.online/reset-password?token=...&role=...
  const appUrl = 'https://campuscompanion.online';

  const resetLink = appUrl + '/reset-password?token=' + encodeURIComponent(token) + '&role=' + encodeURIComponent(role);
  const roleLabel = role === 'dosen' ? 'Dosen' : 'Mahasiswa';

  e.message.from.name = 'Campus Companion';
  e.message.subject = 'Atur ulang kata sandi ' + roleLabel + ' — Campus Companion';
  e.message.html =
    '<div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;color:#243047">' +
    '<h2 style="color:#253e6b">Atur ulang kata sandi Anda</h2>' +
    '<p>Halo,</p>' +
    '<p>Anda menerima email ini karena ada permintaan untuk mengatur ulang kata sandi akun ' + roleLabel + ' Campus Companion Anda.</p>' +
    '<p>Klik tautan berikut untuk membuat kata sandi baru. Tautan ini berlaku 30 menit dan hanya dapat digunakan satu kali:</p>' +
    '<p><a href="' + resetLink + '" style="display:inline-block;background:#2c6de6;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:600">Atur kata sandi baru</a></p>' +
    '<p style="font-size:13px;color:#8a93a4">Jika tombol di atas tidak berfungsi, salin tautan berikut ke peramban Anda:<br/>' +
    '<a href="' + resetLink + '" style="word-break:break-all;color:#2c6de6">' + resetLink + '</a></p>' +
    '<p>Jika Anda tidak meminta pengaturan ulang kata sandi, abaikan email ini. Akun Anda tetap aman.</p>' +
    '<hr style="border:0;border-top:1px solid #e8edf4;margin:20px 0"/>' +
    '<p style="font-size:11px;color:#8a93a4">Campus Companion — Program Studi Sistem dan Teknologi Informasi, FTII, UHAMKA</p>' +
    '</div>';
  e.message.text =
    'Atur ulang kata sandi ' + roleLabel + ' Campus Companion\n\n' +
    'Anda menerima email ini karena ada permintaan untuk mengatur ulang kata sandi akun Anda.\n' +
    'Buka tautan berikut untuk membuat kata sandi baru (berlaku 30 menit, sekali pakai):\n' +
    resetLink + '\n\n' +
    'Jika Anda tidak memintanya, abaikan email ini.\n\n' +
    'Campus Companion — Program Studi Sistem dan Teknologi Informasi, FTII, UHAMKA';

  e.next();
}, 'users');
