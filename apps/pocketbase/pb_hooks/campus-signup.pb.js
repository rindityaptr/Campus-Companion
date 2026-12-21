/// <reference path="../pb_data/types.d.ts" />

// Server-side enforcement of the v2.1 registration rules:
//  - Public self-registration is restricted to @uhamka.ac.id campus email and
//    is always forced to the "mahasiswa" role (admin/dosen cannot be claimed).
//  - Accounts created by Admin Prodi are pre-verified (activated), so dosen and
//    admin-managed mahasiswa accounts can sign in immediately after they set a
//    password through the invitation link.
onRecordCreateRequest((e) => {
  const auth = e.requestInfo().auth;
  const isAdmin = !!auth && auth.getString('role') === 'admin';

  if (!isAdmin) {
    const email = String(e.requestInfo().body['email'] || '').toLowerCase().trim();
    if (!email.endsWith('@uhamka.ac.id')) {
      throw new BadRequestError(
        'Pendaftaran hanya tersedia untuk email kampus @uhamka.ac.id.',
      );
    }
    // Checked here, not only in campus-admin-management.pb.js: that hook runs
    // before role is forced below, so a request without "role" skipped its PA check.
    if (e.record.getString('pa')) {
      throw new ForbiddenError('Penetapan Dosen PA hanya dilakukan admin.');
    }
    e.record.set('role', 'mahasiswa');
    e.record.set('verified', false);
    e.record.set('nidn', '');
    if (!e.record.getString('nim').trim()) {
      throw new BadRequestError('NIM wajib diisi.');
    }
  }

  // Validate new student academic data without changing existing accounts.
  function validateAcademicData() {
    const nextYear = new Date().getFullYear() + 1;
    const cohort = e.record.getString('angkatan');
    if (!/^[0-9]{4}$/.test(cohort) || Number(cohort) < 2000 || Number(cohort) > nextYear) {
      throw new BadRequestError('Angkatan harus tepat 4 angka, dari 2000 sampai ' + nextYear + '.');
    }
    const programs = ['Sistem dan Teknologi Informasi', 'Teknik Informatika', 'Teknik Mesin', 'Teknik Elektro', 'Teknologi Rekayasa Mekatronika'];
    if (!programs.includes(e.record.getString('program_studi'))) {
      throw new BadRequestError('Pilih program studi dari daftar yang tersedia.');
    }
  }
  if (e.record.getString('role') === 'mahasiswa') validateAcademicData();

  // NIM is the mahasiswa login identifier, so it must be unique.
  const nim = e.record.getString('nim').trim();
  if (e.record.getString('role') === 'mahasiswa' && nim) {
    e.record.set('nim', nim);
    const taken = $app.findRecordsByFilter('users', "role = 'mahasiswa' && nim = {:nim}", '', 1, 0, { nim });
        if (taken.length) throw new BadRequestError('NIM sudah terdaftar. Hubungi Admin jika ini NIM Anda.');
  }

  // Akun buatan Admin Prodi langsung aktif. Diset SEBELUM e.next() supaya
  // status "verified" sudah true saat hook onRecordAfterCreateSuccess
  // (users-send-verification.pb.js) dijalankan — sehingga email verifikasi OTP
  // tidak terkirim ke akun dosen/mahasiswa buatan admin yang memang sudah
  // pre-aktif via undangan. (Mengirim "verified" dari body request admin tetap
  // ditolak PocketBase, tetapi menetapkannya di sisi server lewat
  // e.record.set() sebelum penyimpanan aman: validasi yang berjalan sama
  // dengan penyimpanan ulang pasca-create yang sudah dipakai sebelumnya.)
  if (isAdmin && !e.record.getBool('verified')) {
    e.record.set('verified', true);
  }

  e.next();
}, 'users');

// Brand the OTP email so the code is clearly from Campus Companion. The same
// one-time code flow powers both mahasiswa account activation and dosen
// password recovery, so the wording is generic ("verifikasi").
onMailerRecordOTPSend((e) => {
  const code = e.meta.password;
  e.message.from.name = 'Campus Companion';
  e.message.subject = 'Kode verifikasi Campus Companion';
  e.message.html =
    '<div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;color:#243047">' +
    '<h2 style="color:#253e6b">Kode verifikasi Campus Companion</h2>' +
    '<p>Gunakan kode berikut untuk memverifikasi identitas Anda:</p>' +
    '<p style="font-size:28px;font-weight:700;letter-spacing:6px;color:#2c6de6;background:#edf3ff;display:inline-block;padding:12px 18px;border-radius:8px">' +
    code +
    '</p>' +
    '<p>Kode ini berlaku 5 menit dan hanya dapat digunakan satu kali. Jika Anda tidak merasa memintanya, abaikan email ini.</p>' +
    '<hr style="border:0;border-top:1px solid #e8edf4;margin:20px 0"/>' +
    '<p style="font-size:11px;color:#8a93a4">Campus Companion — Program Studi Sistem dan Teknologi Informasi, FTII, UHAMKA</p>' +
    '</div>';
  e.next();
}, 'users');

// NIM must stay unique when Admin Prodi edits a mahasiswa account.
onRecordUpdateRequest((e) => {
  const nim = e.record.getString('nim').trim();
  if (e.record.getString('role') === 'mahasiswa' && nim && nim !== e.record.original().getString('nim')) {
    const taken = $app.findRecordsByFilter('users', "role = 'mahasiswa' && nim = {:nim} && id != {:id}", '', 1, 0, { nim, id: e.record.id });
    if (taken.length) throw new BadRequestError('NIM sudah digunakan akun lain.');
    e.record.set('nim', nim);
  }
  e.next();
}, 'users');

// An account that never confirmed its email OTP cannot sign in with a password,
// including direct calls to PocketBase. A correct password gets 403 so the app
// can resume activation; a wrong password still gets the normal 400.
// Activation itself uses auth-with-otp, which this hook does not touch.
onRecordAuthWithPasswordRequest((e) => {
  // Each account-IP pair has its own rolling budget; another IP cannot lock
  // the account. Use PocketBase's trusted-proxy resolution, not raw headers.
  // Store JSON so the value remains portable between isolated JSVM handlers.
  function recentFailures(value, now) {
    const times = value ? JSON.parse(String(value)) : [];
    return times.filter((time) => time > now - 15 * 60 * 1000);
  }

  if (!e.record) {
    e.next();
    return;
  }

  const now = Date.now();
  const ip = e.realIP() || e.remoteIP();
  const key = 'campus:password-failures:' + e.record.id + ':' + ip;
  const passwordMatches = e.record.validatePassword(e.password);
  let blocked = false;
  let retrySeconds = 0;

  // Atomic read/modify/write prevents concurrent failures for this pair bypassing 10.
  $app.store().setFunc(key, (value) => {
    const times = recentFailures(value, now);
    if (times.length >= 10) {
      blocked = true;
      retrySeconds = Math.max(1, Math.ceil((times[0] + 15 * 60 * 1000 - now) / 1000));
    } else if (!passwordMatches) {
      times.push(now);
    }
    return JSON.stringify(times);
  });

  if (blocked) {
    e.response.header().set('Retry-After', String(retrySeconds));
    throw new TooManyRequestsError('Terlalu banyak kata sandi salah untuk akun ini dari alamat IP ini. Coba lagi setelah ' + retrySeconds + ' detik.');
  }
  if (!e.record.getBool('verified') && passwordMatches) {
    throw new ForbiddenError('Akun belum diaktifkan. Verifikasi email kampus Anda dengan kode OTP.');
  }
  // Clear only after the full authentication chain succeeds. Failed passwords
  // and rejections by subsequent hooks must keep this pair's failure history.
  e.next();
  if (passwordMatches) $app.store().remove(key);
}, 'users');

// Aktivasi akun dengan kode OTP.
//
// PENTING: status "verified" diset SEBELUM e.next(). Untuk akun yang belum
// terverifikasi, proses bawaan PocketBase saat login OTP mengubah akun itu
// sendiri (menandai verified dan, sebagai pengaman bawaan terhadap
// pengambilalihan akun, dapat mengganti kata sandinya). Gejalanya: kata sandi
// pendaftaran tidak berlaku lagi dan mahasiswa harus memakai Lupa Password.
// Dengan menandai akun aktif lebih dulu, proses bawaan untuk akun belum
// terverifikasi itu dilewati dan kata sandi pendaftaran tetap berlaku.
// Kode OTP sudah divalidasi PocketBase sebelum hook ini dipanggil, dan hanya
// akun yang emailnya sama dengan tujuan OTP yang ditandai aktif.
onRecordAuthWithOTPRequest((e) => {
  if (e.record && !e.record.getBool('verified')) {
    let sentTo = '';
    try { sentTo = String(e.otp.sentTo() || ''); } catch (_) { sentTo = ''; }
    const email = e.record.getString('email').toLowerCase();
    if (!sentTo || sentTo.toLowerCase() === email) {
      e.record.set('verified', true);
      e.app.save(e.record);
    }
  }
  e.next();
}, 'users');