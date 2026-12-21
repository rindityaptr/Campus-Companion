/// <reference path="../pb_data/types.d.ts" />

// A self-service password change always needs the current password, including
// for app admins, whose broader collection rule otherwise permits account edits.
onRecordUpdateRequest((e) => {
  const auth = e.requestInfo().auth;
  const body = e.requestInfo().body;
  const original = e.record.original();
  function validateAcademicChanges() {
    const cohort = e.record.getString('angkatan');
    if (e.record.getString('role') === 'mahasiswa' && cohort !== original.getString('angkatan')) {
      const isAdmin = !!auth && auth.getString('role') === 'admin';
      if (!isAdmin && (!auth || auth.id !== e.record.id || auth.getString('role') !== 'mahasiswa' || original.getString('angkatan') !== '')) {
        throw new ForbiddenError('Angkatan yang sudah terisi hanya dapat diubah oleh admin.');
      }
      const nextYear = new Date().getFullYear() + 1;
      if (!/^[0-9]{4}$/.test(cohort) || Number(cohort) < 2000 || Number(cohort) > nextYear) {
        throw new BadRequestError('Angkatan harus tepat 4 angka, dari 2000 sampai ' + nextYear + '.');
      }
    }
    if (e.record.getString('program_studi') !== original.getString('program_studi')) {
      const programs = ['Sistem dan Teknologi Informasi', 'Teknik Informatika', 'Teknik Mesin', 'Teknik Elektro', 'Teknologi Rekayasa Mekatronika'];
      if (!programs.includes(e.record.getString('program_studi'))) {
        throw new BadRequestError('Pilih program studi dari daftar yang tersedia.');
      }
    }
  }
  validateAcademicChanges();
  if (auth && auth.id === e.record.id && body.password) {
    const account = $app.findRecordById('users', auth.id);
    if (!account.validatePassword(String(body.oldPassword || ''))) throw new BadRequestError('Kata sandi lama tidak cocok.');
  }
  if (auth && auth.id === e.record.id && auth.getString('role') !== 'admin') {
    const original = e.record.original();
    if (e.record.getString('nim') !== original.getString('nim') || e.record.getString('nidn') !== original.getString('nidn') || e.record.getString('role') !== original.getString('role') || e.record.getBool('verified') !== original.getBool('verified')) throw new ForbiddenError('Identitas dan status akun tidak dapat diubah melalui profil.');
  }
  e.next();
}, 'users');

// Keep searchable author snapshots aligned with the account, while display is
// also enriched from the current account by campus-community.pb.js.
onRecordAfterUpdateSuccess((e) => {
  try {
    const name = e.record.getString('name') || 'Pengguna';
    const avatar = e.record.getString('avatar');
    for (const collection of ['posts', 'replies']) {
      const records = $app.findAllRecords(collection, $dbx.exp('owner = {:owner}', {owner:e.record.id}));
      for (const record of records) {
        if (record.getString('author_name') !== name || record.getString('author_avatar') !== avatar) {
          record.set('author_name', name);
          record.set('author_avatar', avatar);
          $app.save(record);
        }
      }
    }
  } catch (err) {
    $app.logger().error('Sinkronisasi profil komunitas gagal', 'error', String(err));
  }
  e.next();
}, 'users');

onRecordCreateRequest((e) => {
  const auth = e.requestInfo().auth;
  if (!auth || e.record.getString('owner') !== auth.id) throw new ForbiddenError('Akses ditolak.');
  const post = $app.findRecordById('posts', e.record.getString('post'));
  if (post.getString('kind') !== 'event') throw new BadRequestError('Hanya event yang dapat diikuti.');
  const eventDate = post.getString('event_date').slice(0, 10);
  const todayWIB = new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
  if (eventDate && eventDate < todayWIB) throw new BadRequestError('Event telah selesai.');
  e.next();
}, 'event_participations');
