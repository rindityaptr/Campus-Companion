/// <reference path="../pb_data/types.d.ts" />

onRecordCreateRequest((e) => {
  const auth = e.requestInfo().auth;
  if (!auth) throw new ForbiddenError('Silakan masuk terlebih dahulu.');
  e.record.set('owner', auth.id);
  if (!e.record.getString('body').trim()) throw new BadRequestError('Isi postingan wajib diisi.');
  e.record.set('author_name', auth.getString('name') || 'Pengguna');
  e.record.set('author_avatar', auth.getString('avatar'));
  const kind = e.record.getString('kind');
  if (kind !== 'diskusi' && kind !== 'event') throw new BadRequestError('Jenis postingan tidak valid.');
  if (kind === 'event') {
    const date = e.record.getString('event_date');
    const parsed = new Date(date + 'T00:00:00Z');
    if (!e.record.getString('title').trim() || !/^\d{4}-\d{2}-\d{2}$/.test(date) || isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date || !e.record.getString('event_time').trim() || !e.record.getString('event_location').trim()) throw new BadRequestError('Lengkapi informasi event dengan tanggal yang valid.');
    const eventLink = e.record.getString('event_link').trim();
    if (eventLink && !/^https?:\/\/\S+$/i.test(eventLink)) throw new BadRequestError('Link form pendaftaran harus diawali http:// atau https://');
    e.record.set('event_link', eventLink);
  } else {
    e.record.set('event_link','');
    e.record.set('event_date',''); e.record.set('event_time',''); e.record.set('event_location','');
  }
  e.record.set('category', kind === 'event' ? 'Event' : 'Forum Diskusi');
  e.next();
}, 'posts');

onRecordUpdateRequest((e) => {
  const original = e.record.original();
  e.record.set('owner', original.getString('owner'));
  if (!e.record.getString('body').trim()) throw new BadRequestError('Isi postingan wajib diisi.');
  e.record.set('author_name', original.getString('author_name'));
  e.record.set('author_avatar', original.getString('author_avatar'));
  const kind = e.record.getString('kind');
  if (kind !== 'diskusi' && kind !== 'event') throw new BadRequestError('Jenis postingan tidak valid.');
  if (kind === 'event') {
    const date = e.record.getString('event_date'); const parsed = new Date(date + 'T00:00:00Z');
    if (!e.record.getString('title').trim() || !/^\d{4}-\d{2}-\d{2}$/.test(date) || isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date || !e.record.getString('event_time').trim() || !e.record.getString('event_location').trim()) throw new BadRequestError('Lengkapi informasi event dengan tanggal yang valid.');
      const eventLink = e.record.getString('event_link').trim();
    if (eventLink && !/^https?:\/\/\S+$/i.test(eventLink)) throw new BadRequestError('Link form pendaftaran harus diawali http:// atau https://');
    e.record.set('event_link', eventLink);
  } else if (kind === 'diskusi') {
    e.record.set('event_link','');
    e.record.set('event_date','');
    e.record.set('event_time', ''); e.record.set('event_location', '');
  }
  if (kind) e.record.set('category', kind === 'event' ? 'Event' : 'Forum Diskusi');
  // Form lama dapat mengirim kembali tampilan berbintang yang tidak diubah.
  // Pertahankan nilai asli; perubahan baru disensor hanya saat dibaca.
  function preserveUnchanged(field) {
    const before = original.getString(field);
    const incoming = e.record.getString(field);
    const spans = [];
    let shift = 0;
    const shown = require(`${__hooks}/profanity.js`).censor(before, (raw, masked, start) => {
      spans.push({ raw, start: start + shift, end: start + shift + masked.length });
      shift += masked.length - raw.length;
    });
    if (incoming === shown) { e.record.set(field, before); return; }
    // Pulihkan bagian berbintang yang tetap sama di awal/akhir edit lama.
    let prefix = 0;
    while (prefix < shown.length && prefix < incoming.length && shown[prefix] === incoming[prefix]) prefix++;
    let suffix = 0;
    while (suffix < shown.length - prefix && suffix < incoming.length - prefix && shown[shown.length - 1 - suffix] === incoming[incoming.length - 1 - suffix]) suffix++;
    let next = incoming;
    for (let i = spans.length - 1; i >= 0; i--) {
      const span = spans[i];
      const offset = span.end <= prefix ? 0 : span.start >= shown.length - suffix ? incoming.length - shown.length : null;
      if (offset !== null) next = next.slice(0, span.start + offset) + span.raw + next.slice(span.end + offset);
    }
    e.record.set(field, next);
  }
  for (const field of ['title', 'body', 'event_location']) preserveUnchanged(field);
  e.next();
}, 'posts');

onRecordCreateRequest((e) => {
  const auth = e.requestInfo().auth;
  if (!auth) throw new ForbiddenError('Silakan masuk terlebih dahulu.');
  e.record.set('owner', auth.id);
  if (!e.record.getString('body').trim()) throw new BadRequestError('Komentar wajib diisi.');
  const parentId = e.record.getString('parent_reply');
  if (parentId) {
    let parent;
    try { parent = $app.findRecordById('replies', parentId); } catch (_) { throw new BadRequestError('Komentar yang dibalas tidak ditemukan.'); }
    if (parent.getString('post') !== e.record.getString('post')) throw new BadRequestError('Komentar yang dibalas tidak sesuai dengan postingan.');
  }
  e.record.set('author_name', auth.getString('name') || 'Pengguna');
  e.record.set('author_avatar', auth.getString('avatar'));
  e.next();
}, 'replies');

onRecordUpdateRequest((e) => {
  const original = e.record.original();
  e.record.set('owner', original.getString('owner'));
  e.record.set('post', original.getString('post'));
  e.record.set('parent_reply', original.getString('parent_reply'));
  e.record.set('author_name', original.getString('author_name'));
  e.record.set('author_avatar', original.getString('author_avatar'));
  // Simpan teks edit asli. Sensor tampilan tidak boleh menjadi data pengganti.
  function preserveUnchanged() {
    const before = original.getString('body');
    const incoming = e.record.getString('body');
    const spans = [];
    let shift = 0;
    const shown = require(`${__hooks}/profanity.js`).censor(before, (raw, masked, start) => {
      spans.push({ raw, start: start + shift, end: start + shift + masked.length });
      shift += masked.length - raw.length;
    });
    if (incoming === shown) { e.record.set('body', before); return; }
    let prefix = 0;
    while (prefix < shown.length && prefix < incoming.length && shown[prefix] === incoming[prefix]) prefix++;
    let suffix = 0;
    while (suffix < shown.length - prefix && suffix < incoming.length - prefix && shown[shown.length - 1 - suffix] === incoming[incoming.length - 1 - suffix]) suffix++;
    let next = incoming;
    for (let i = spans.length - 1; i >= 0; i--) {
      const span = spans[i];
      const offset = span.end <= prefix ? 0 : span.start >= shown.length - suffix ? incoming.length - shown.length : null;
      if (offset !== null) next = next.slice(0, span.start + offset) + span.raw + next.slice(span.end + offset);
    }
    e.record.set('body', next);
  }
  preserveUnchanged();
  if (!e.record.getString('body').trim()) throw new BadRequestError('Komentar wajib diisi.');
  e.next();
}, 'replies');

onRecordCreateRequest((e) => {
  const auth = e.requestInfo().auth;
  if (!auth) throw new ForbiddenError('Silakan masuk terlebih dahulu.');
  e.record.set('owner', auth.id);
  if (!e.record.getString('reason').trim()) throw new BadRequestError('Alasan laporan wajib diisi.');
  e.next();
}, 'post_reports');

// Sensor pada respons list/detail/realtime juga melindungi konten lama tanpa mengubah database.
// Identitas Community tetap berasal dari akun penulis yang terhubung.
onRecordEnrich((e) => {
  const fields = e.record.collection().name === 'posts' ? ['title', 'body', 'event_location'] : ['body'];
  const auth = e.requestInfo && e.requestInfo.auth;
  // Hanya penulis menerima salinan asli untuk editor, bukan pembaca lain/admin.
  if (auth && auth.id === e.record.getString('owner')) {
    e.record.withCustomData(true);
    for (const field of fields) e.record.set('edit_' + field, e.record.getString(field));
  }
  require(`${__hooks}/profanity.js`).censorRecord(e.record, fields);
  try {
    const author = $app.findRecordById('users', e.record.getString('owner'));
    e.record.set('author_name', author.getString('name') || 'Pengguna');
    e.record.set('author_avatar', author.getString('avatar') ? '/hcgi/platform/api/files/' + author.collection().id + '/' + author.id + '/' + author.getString('avatar') : '');
  } catch (_) { e.record.set('author_name', 'Pengguna'); e.record.set('author_avatar', ''); }
  e.next();
}, 'posts', 'replies');