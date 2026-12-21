/// <reference path="../pb_data/types.d.ts" />
onRecordCreateRequest((e) => {
  // File baru belum punya nama sebelum tersimpan, jadi cek juga file yang belum tersimpan.
  const newUploadCount = (record) => { try { return record.getUnsavedFiles('file').length; } catch (_) { return 0; } };
  const auth = e.requestInfo().auth;
  if (!auth || auth.getString('role') !== 'mahasiswa' || e.record.getString('owner') !== auth.id) throw new ForbiddenError('Akses ditolak.');
  if (!newUploadCount(e.record) && !e.record.getString('file')) throw new BadRequestError('Unggah bukti terlebih dahulu.');
  const duplicates = $app.findRecordsByFilter('evidence', 'owner = {:owner} && requirement = {:requirement}', '', 1, 0, {owner:auth.id, requirement:e.record.getString('requirement')});
  if (duplicates.length) throw new BadRequestError('Bukti sudah ada. Gunakan ganti bukti.');
  e.record.set('status','Menunggu Verifikasi');
  e.record.set('note','');
  e.next();
}, 'evidence');
onRecordUpdateRequest((e) => {
  // File baru belum punya nama sebelum tersimpan, jadi cek juga file yang belum tersimpan.
  const newUploadCount = (record) => { try { return record.getUnsavedFiles('file').length; } catch (_) { return 0; } };
  const auth = e.requestInfo().auth;
  const original = e.record.original();
  if (!auth || e.record.getString('owner') !== original.getString('owner') || e.record.getString('requirement') !== original.getString('requirement')) throw new BadRequestError('Pemilik dan persyaratan tidak dapat diubah.');
  if (auth.getString('role') === 'mahasiswa') {
    if (auth.id !== original.getString('owner')) throw new ForbiddenError('Akses ditolak.');
    if (original.getString('status') === 'Disetujui') throw new ForbiddenError('Bukti yang sudah disetujui tidak dapat diganti. Dosen PA harus mengubah status menjadi Ditolak sebelum Anda mengunggah ulang.');
    if (!newUploadCount(e.record) && (!e.record.getString('file') || e.record.getString('file') === original.getString('file'))) throw new BadRequestError('Unggah bukti baru untuk mengajukan ulang.');
    e.record.set('status','Menunggu Verifikasi');
    e.record.set('note','');
  } else {
    const student = $app.findRecordById('users', original.getString('owner'));
    if (auth.getString('role') !== 'admin' && (auth.getString('role') !== 'dosen' || student.getString('pa') !== auth.id)) throw new ForbiddenError('Bukan mahasiswa bimbingan Anda.');
    if (!original.getString('file')) throw new BadRequestError('Bukti belum tersedia untuk diverifikasi.');
    if (e.requestInfo().body.reviewed_file !== original.getString('file')) throw new BadRequestError('Mahasiswa baru saja mengganti bukti. Buka ulang dan periksa file terbaru.');
    if (newUploadCount(e.record) || e.record.getString('file') !== original.getString('file') || e.record.getString('student_note') !== original.getString('student_note')) throw new BadRequestError('Dosen hanya dapat memverifikasi bukti.');
    if (!['Disetujui','Ditolak'].includes(e.record.getString('status')) || !e.record.getString('note').trim()) throw new BadRequestError('Pilih hasil dan isi catatan verifikasi.');
  }
  e.next();
}, 'evidence');
onRecordAfterCreateSuccess((e) => {
  try { const student=$app.findRecordById('users',e.record.getString('owner')); const pa=student.getString('pa'); if(pa){const n=new Record($app.findCollectionByNameOrId('notifications'));n.set('owner',pa);n.set('body','Bukti baru dari '+student.getString('name')+' menunggu verifikasi.');n.set('read',false);$app.save(n);} } catch(err) { $app.logger().error('Notifikasi bukti gagal', 'error', String(err)); }
  e.next();
}, 'evidence');
onRecordAfterUpdateSuccess((e) => {
  try { if(e.record.getString('status')!=='Menunggu Verifikasi'){const n=new Record($app.findCollectionByNameOrId('notifications'));n.set('owner',e.record.getString('owner'));n.set('body','Hasil verifikasi: '+e.record.getString('status')+'. '+e.record.getString('note'));n.set('read',false);$app.save(n);}else{const student=$app.findRecordById('users',e.record.getString('owner'));if(student.getString('pa')){const n=new Record($app.findCollectionByNameOrId('notifications'));n.set('owner',student.getString('pa'));n.set('body','Bukti perbaikan dari '+student.getString('name')+' menunggu verifikasi.');n.set('read',false);$app.save(n);}} } catch(err) { $app.logger().error('Notifikasi bukti gagal', 'error', String(err)); }
  e.next();
}, 'evidence');