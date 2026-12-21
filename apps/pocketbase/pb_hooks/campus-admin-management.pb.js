/// <reference path="../pb_data/types.d.ts" />

// Show private lecturer email only to an authenticated app administrator.
// In onRecordEnrich, `requestInfo` is a property (not a function like in request
// events), so read it defensively and tolerate either shape inside try/catch.
onRecordEnrich((e) => {
  let auth;
  try {
    const info = typeof e.requestInfo === 'function' ? e.requestInfo() : e.requestInfo;
    auth = info && info.auth;
  } catch (_) { auth = null; }
  if (auth && auth.getString('role') === 'admin' && e.record.getString('role') === 'dosen') e.record.unhide('email');
  e.next();
}, 'users');

// Preserve lecturer identity and prevent ambiguous NIDN sign-ins. Existing legacy
// accounts can still be managed without retroactively changing their identifiers.
onRecordCreateRequest((e) => {
  const auth=e.requestInfo().auth;
  if (!auth || auth.getString('role') !== 'admin') e.record.set('disabled',false);
  if (e.record.getString('role') === 'dosen') {
    if (!e.record.getString('name').trim()) throw new BadRequestError('Nama dosen wajib diisi.');
    const nidn=e.record.getString('nidn').trim();
    const email=e.record.getString('email').trim().toLowerCase();
    if (!/^\d{10}$/.test(nidn)) throw new BadRequestError('NIDN harus terdiri dari 10 angka.');
    if (!/^[^@\s]+@uhamka\.ac\.id$/.test(email)) throw new BadRequestError('Gunakan email kampus @uhamka.ac.id.');
    if (e.app.findRecordsByFilter('users', 'role = "dosen" && nidn = {:nidn}', '', 1, 0, {nidn}).length) throw new BadRequestError('NIDN sudah digunakan.');
    e.record.set('nidn',nidn);e.record.set('email',email);
    // Admin needs the lecturer address for invitations; do not expose it to students.
    e.record.set('emailVisibility',false);
  }
  if (e.record.getBool('disabled') && e.record.getString('role') !== 'dosen') throw new BadRequestError('Penonaktifan hanya tersedia untuk akun dosen.');
  const pa=e.record.getString('pa');
  if (e.record.getString('role') === 'mahasiswa' && pa) {
    if (!auth || auth.getString('role') !== 'admin') throw new ForbiddenError('Penetapan Dosen PA hanya dilakukan admin.');
    let lecturer;
    try { lecturer=e.app.findRecordById('users',pa); } catch (_) { throw new BadRequestError('Dosen PA tidak ditemukan.'); }
    if (lecturer.getString('role') !== 'dosen' || lecturer.getBool('disabled')) throw new BadRequestError('Pilih Dosen PA yang aktif.');
  }
  e.next();
  if (e.record.getString('role') === 'mahasiswa' && pa) {
    const h=new Record(e.app.findCollectionByNameOrId('pa_assignment_history'));
    h.set('student_id',e.record.id);h.set('student_name',e.record.getString('name'));h.set('new_pa',pa);h.set('actor',auth.id);e.app.save(h);
  }
}, 'users');

onRecordUpdateRequest((e) => {
  const auth=e.requestInfo().auth;
  const original=e.record.original();
  // Expanded manageRule permits admin-created verified students, but must not
  // allow admins to take over an existing student's credentials.
  if (auth && auth.getString('role') === 'admin' && original.getString('role') === 'mahasiswa') {
    const body=e.requestInfo().body;
    if (e.record.getString('email') !== original.getString('email')) throw new ForbiddenError('Admin tidak dapat mengganti email mahasiswa yang sudah ada.');
    if (Object.prototype.hasOwnProperty.call(body, 'password') || Object.prototype.hasOwnProperty.call(body, 'passwordConfirm')) throw new ForbiddenError('Admin tidak dapat mengganti kata sandi mahasiswa yang sudah ada.');
  }
  const oldPa=original.getString('pa');
  const newPa=e.record.getString('pa');
  if (e.record.getBool('disabled') !== original.getBool('disabled') && (original.getString('role') !== 'dosen' || e.record.getString('role') !== 'dosen')) throw new BadRequestError('Penonaktifan hanya tersedia untuk akun dosen.');
  if (original.getString('role') === 'dosen' && e.record.getString('role') !== 'dosen') throw new BadRequestError('Peran dosen tidak dapat diubah.');
  if (original.getString('role') !== 'dosen' && e.record.getString('role') === 'dosen') throw new BadRequestError('Buat akun dosen terpisah untuk menjaga riwayat mahasiswa.');
  if (e.record.getString('role') === 'dosen') {
    if (!e.record.getString('name').trim()) throw new BadRequestError('Nama dosen wajib diisi.');
    if (auth && auth.getString('role') === 'admin' && auth.id !== e.record.id && String(e.requestInfo().body.password || '').trim()) throw new ForbiddenError('Dosen mengatur sendiri kata sandinya melalui tautan pemulihan.');
    const nidn=e.record.getString('nidn').trim();
    const email=e.record.getString('email').trim().toLowerCase();
    if (nidn !== original.getString('nidn')) {
      if (!/^\d{10}$/.test(nidn)) throw new BadRequestError('NIDN harus terdiri dari 10 angka.');
      if (e.app.findRecordsByFilter('users', 'role = "dosen" && nidn = {:nidn} && id != {:id}', '', 1, 0, {nidn,id:e.record.id}).length) throw new BadRequestError('NIDN sudah digunakan.');
      e.record.set('nidn',nidn);
    }
    if (email !== original.getString('email').toLowerCase()) {
      if (!/^[^@\s]+@uhamka\.ac\.id$/.test(email)) throw new BadRequestError('Gunakan email kampus @uhamka.ac.id.');
      e.record.set('email',email);
    }
    if (e.record.getBool('disabled') && !original.getBool('disabled')) {
      if (e.app.findRecordsByFilter('users', 'role = "mahasiswa" && pa = {:id}', '', 1, 0, {id:e.record.id}).length) throw new BadRequestError('Pindahkan mahasiswa bimbingan sebelum menonaktifkan dosen.');
      e.record.refreshTokenKey();
    }
  }
  if (e.record.getString('role') === 'mahasiswa' && newPa !== oldPa && newPa) {
    let lecturer;
    try { lecturer=e.app.findRecordById('users',newPa); } catch (_) { throw new BadRequestError('Dosen PA tidak ditemukan.'); }
    if (lecturer.getString('role') !== 'dosen' || lecturer.getBool('disabled')) throw new BadRequestError('Pilih Dosen PA yang aktif.');
  }
  const studentId=e.record.id; const studentName=e.record.getString('name'); const actor=auth ? auth.id : '';
  const changed=e.record.getString('role') === 'mahasiswa' && oldPa !== newPa;
  e.next();
  if (changed) {
    const h=new Record(e.app.findCollectionByNameOrId('pa_assignment_history'));
    h.set('student_id',studentId);h.set('student_name',studentName);h.set('previous_pa',oldPa);h.set('new_pa',newPa);h.set('actor',actor);e.app.save(h);
  }
}, 'users');

// Akun dosen boleh dihapus admin, asalkan sudah tidak punya mahasiswa bimbingan.
// Riwayat penetapan PA tetap tersimpan (disimpan sebagai teks, bukan relasi).
onRecordDeleteRequest((e) => {
  if (e.record.getString('role') === 'dosen') {
    const assigned = e.app.findRecordsByFilter('users', "role = 'mahasiswa' && pa = {:id}", '', 1, 0, {id: e.record.id});
    if (assigned.length) throw new BadRequestError('Pindahkan semua mahasiswa bimbingan ke dosen lain sebelum menghapus akun dosen ini.');
  }
  e.next();
}, 'users');

// Postingan yang pernah dilaporkan tidak dihapus permanen agar riwayat laporan
// tetap ada untuk admin. Saat pemilik/admin menghapusnya, postingan cukup
// disembunyikan: hilang dari Community, tapi tetap terlihat di menu Moderasi.
onRecordDeleteRequest((e) => {
  const reports=e.app.findRecordsByFilter('post_reports', 'post = {:id}', '', 1, 0, {id:e.record.id});
  if (reports.length) {
    e.record.set('moderation_hidden', true);
    e.app.save(e.record);
    return e.noContent(204); // dianggap berhasil dihapus oleh aplikasi
  }
  e.next();
}, 'posts');

onRecordCreateRequest((e) => {
  e.record.set('moderation_hidden',false);
  e.next();
}, 'posts');

onRecordCreateRequest((e) => {
  const post=e.app.findRecordById('posts',e.record.getString('post'));
  if (post.getBool('moderation_hidden')) throw new BadRequestError('Postingan tidak tersedia.');
  e.next();
}, 'replies');

onRecordCreateRequest((e) => {
  const post=e.app.findRecordById('posts',e.record.getString('post'));
  if (post.getBool('moderation_hidden')) throw new BadRequestError('Postingan tidak tersedia.');
  const auth=e.requestInfo().auth;
  if (!auth) throw new ForbiddenError('Masuk diperlukan.');
  const pending=e.app.findRecordsByFilter('post_reports', 'owner = {:owner} && post = {:post} && reply = {:reply} && status != "selesai"', '', 1, 0, {
    owner:auth.id, post:e.record.getString('post'), reply:e.record.getString('reply'),
  });
  if (pending.length) throw new BadRequestError('Anda sudah memiliki laporan yang belum selesai untuk konten ini. Tunggu hingga admin menyelesaikan laporan sebelumnya.');
  e.record.set('status','');e.record.set('resolution','');e.record.set('moderator','');
  e.next();
}, 'post_reports');

onRecordUpdateRequest((e) => {
  const auth=e.requestInfo().auth;
  if (!auth || auth.getString('role') !== 'admin') throw new ForbiddenError('Hanya admin dapat menangani laporan.');
  if (e.record.getString('owner') !== e.record.original().getString('owner') || e.record.getString('post') !== e.record.original().getString('post') || e.record.getString('reason') !== e.record.original().getString('reason')) throw new BadRequestError('Isi laporan tidak dapat diubah.');
  if (e.record.getString('status') !== 'selesai') throw new BadRequestError('Status laporan tidak valid.');
  e.record.set('moderator',auth.id);
  e.next();
}, 'post_reports');