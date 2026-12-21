/// <reference path="../pb_data/types.d.ts" />

// Notifikasi tambahan (selain verifikasi bukti di campus-evidence.pb.js):
//  - komentar baru di postingan Community  -> pemilik postingan
//  - balasan pada komentar                 -> pemilik komentar yang dibalas
//  - persyaratan roadmap baru               -> semua mahasiswa
// Setiap kegagalan hanya dicatat di log, tidak menggagalkan aksi utamanya.
// Catatan: fungsi bantu ditulis di dalam handler karena PocketBase menjalankan
// tiap handler di konteks terpisah (variabel di luar handler tidak terbaca).

onRecordAfterCreateSuccess((e) => {
  const notify = (owner, body, link) => {
    const n = new Record(e.app.findCollectionByNameOrId('notifications'));
    n.set('owner', owner);
    n.set('body', body);
    n.set('read', false);
    try { n.set('link', link); } catch (_) { }
    e.app.save(n);
  };
  try {
    const reply = e.record;
    const actor = reply.getString('owner');
    const name = reply.getString('author_name') || 'Seseorang';
    const text = require(`${__hooks}/profanity.js`).censor(reply.getString('body').trim());
    const snippet = text.length > 80 ? text.slice(0, 80) + '…' : text;
    const postId = reply.getString('post');
    const post = e.app.findRecordById('posts', postId);
    const link = '/?tab=community&post=' + postId;
    const postOwner = post.getString('owner');

    let parentOwner = '';
    const parentId = reply.getString('parent_reply');
    if (parentId) {
      try { parentOwner = e.app.findRecordById('replies', parentId).getString('owner'); } catch (_) { }
    }

    if (parentOwner && parentOwner !== actor) {
      notify(parentOwner, 'Balasan komentar: ' + name + ' membalas komentar Anda: "' + snippet + '"', link);
    }
    if (postOwner && postOwner !== actor && postOwner !== parentOwner) {
      notify(postOwner, 'Komentar baru: ' + name + ' mengomentari postingan Anda: "' + snippet + '"', link);
    }
  } catch (err) {
    e.app.logger().error('Notifikasi komentar gagal', 'error', String(err));
  }
  e.next();
}, 'replies');

onRecordAfterCreateSuccess((e) => {
  try {
    const title = e.record.getString('title');
    const deadline = e.record.getString('deadline');
    const body = 'Persyaratan baru: ' + title + (deadline ? ' (batas ' + deadline + ')' : '') + '. Cek di My Roadmap.';
    const collection = e.app.findCollectionByNameOrId('notifications');
    const students = e.app.findAllRecords('users', $dbx.hashExp({ role: 'mahasiswa' }));
    for (const student of students) {
      try {
        const n = new Record(collection);
        n.set('owner', student.id);
        n.set('body', body);
        n.set('read', false);
        try { n.set('link', '/?tab=roadmap'); } catch (_) { }
        e.app.save(n);
      } catch (err) {
        e.app.logger().error('Notifikasi persyaratan gagal', 'student', student.id, 'error', String(err));
      }
    }
  } catch (err) {
    e.app.logger().error('Notifikasi persyaratan gagal', 'error', String(err));
  }
  e.next();
}, 'requirements');