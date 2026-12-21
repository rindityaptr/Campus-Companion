/// <reference path="../pb_data/types.d.ts" />

migrate((app) => {
  const knowledge = app.findCollectionByNameOrId('knowledge');
  const rows = [
    ['Umum', 'Apa itu Campus Companion?', 'Campus Companion adalah aplikasi web yang menyatukan mahasiswa, Dosen PA, dan Admin Prodi dalam satu alur: roadmap kelulusan, unggah bukti persyaratan, verifikasi oleh Dosen PA, komunitas kampus, dan AI Advisor.'],
    ['Umum', 'Siapa saja yang bisa memakai Campus Companion?', 'Ada tiga peran: Mahasiswa (masuk dengan NIM), Dosen PA (masuk dengan NIDN), dan Admin Prodi (masuk dengan email lewat halaman /admin). Saat ini aplikasi hanya untuk sivitas UHAMKA dengan email @uhamka.ac.id.'],
    ['Umum', 'Apakah aplikasi ini berbayar?', 'Tidak. Campus Companion dipakai lewat browser tanpa biaya.'],
    ['Umum', 'Apakah ada aplikasi Android/iOS?', 'Belum. Campus Companion diakses lewat browser dan tampilannya menyesuaikan layar desktop, tablet, maupun ponsel.'],
    ['Umum', 'Apakah Campus Companion terhubung ke SIAKAD?', 'Belum. IPK, SKS, dan transkrip tidak ditarik otomatis; semuanya dibuktikan lewat unggahan berkas yang kemudian diverifikasi Dosen PA.'],
    ['Akun dan Login', 'Bagaimana cara mendaftar sebagai mahasiswa?', 'Buka halaman /login, klik Daftar di sini, lalu isi nama, NIM, program studi, angkatan, email @uhamka.ac.id, dan kata sandi minimal 8 karakter. Kode OTP 6 digit akan dikirim ke email kampus Anda. Masukkan kode itu untuk mengaktifkan akun, lalu masuk dengan NIM dan kata sandi.'],
    ['Akun dan Login', 'Kenapa saya tidak bisa mendaftar dengan email Gmail?', 'Pendaftaran hanya tersedia untuk email kampus @uhamka.ac.id. Aturan ini diperiksa di form dan di server.'],
    ['Akun dan Login', 'Kode OTP tidak masuk ke email saya. Apa yang harus dilakukan?', 'Periksa folder Spam/Promosi. Kode OTP berlaku 5 menit dan hanya bisa dipakai sekali, jadi minta kode baru bila sudah lewat. Jika tetap tidak sampai, hubungi Admin Prodi: admin dapat mengaktifkan akun Anda secara manual.'],
    ['Akun dan Login', 'Muncul pesan “NIM sudah terdaftar”. Bagaimana?', 'Artinya NIM tersebut sudah dipakai akun lain. Jika itu NIM Anda, hubungi Admin Prodi untuk pengecekan.'],
    ['Akun dan Login', 'Saya lupa kata sandi.', 'Gunakan fitur lupa kata sandi di halaman login (tersedia untuk mahasiswa dan dosen). Kode OTP akan dikirim ke email kampus Anda. Kesempatan memasukkan kode dibatasi 5 kali salah.'],
    ['Akun dan Login', 'Bagaimana cara mengganti kata sandi?', 'Buka Profile, lalu bagian keamanan. Anda wajib memasukkan kata sandi lama sebelum membuat kata sandi baru.'],
    ['Akun dan Login', 'Muncul pesan “Server sedang sibuk” saat login.', 'Server membatasi jumlah percobaan login (20 kali per 5 menit) untuk mencegah penebakan kata sandi. Tunggu 1–2 menit lalu coba lagi.'],
    ['Akun dan Login', 'Dosen bisa masuk lewat tab Mahasiswa?', 'Tidak. Dosen masuk lewat tab Dosen dengan NIDN 10 digit, dan mahasiswa lewat tab Mahasiswa dengan NIM. Admin Prodi masuk di halaman /admin.'],
    ['Akun dan Login', 'Bisakah saya mengubah NIM, program studi, atau Dosen PA sendiri?', 'Tidak. Role, NIM, NIDN, dan Dosen PA hanya bisa diubah oleh Admin Prodi. Anda tetap bisa mengubah data profil seperti foto, bio, dan bidang keahlian.'],
    ['Roadmap dan Dashboard', 'Apa isi My Roadmap?', 'My Roadmap berisi daftar persyaratan kelulusan yang ditetapkan Admin Prodi, misalnya 156 SKS, magang, PKM, SBQ, BAM, Baitul Arqam Purnastudi, uji kompetensi, 20 SKS pengayaan, seminar proposal, sidang akhir, dan TOEFL. Setiap persyaratan punya status bukti masing-masing.'],
    ['Roadmap dan Dashboard', 'Bagaimana progres kelulusan dihitung?', 'Progres = jumlah persyaratan yang buktinya Disetujui dibagi jumlah persyaratan aktif. Contoh: 1 dari 11 persyaratan disetujui = 9%. Bukti berstatus Menunggu Verifikasi atau Ditolak belum dihitung, dan hanya bukti versi terbaru yang dipakai.'],
    ['Roadmap dan Dashboard', 'Dari mana semester dan perkiraan lulus saya berasal?', 'Dihitung otomatis dari angkatan Anda dan pengaturan akademik prodi (lama studi, bulan wisuda, batas pengumpulan). Semester ganjil dimulai Agustus dan genap Februari. Jika Anda sudah melewati masa studi normal, Dashboard menampilkan keterangan “melewati masa studi”.'],
    ['Roadmap dan Dashboard', 'Kenapa tenggat persyaratan saya kosong?', 'Tenggat diisi oleh Admin Prodi. Jika belum ditampilkan, berarti admin belum mengisinya. Tanyakan ke Dosen PA atau Admin Prodi untuk jadwal resminya.'],
    ['Roadmap dan Dashboard', 'Dashboard saya tidak menampilkan nama Dosen PA.', 'Berarti Anda belum ditetapkan ke Dosen PA. Segera hubungi Admin Prodi, karena tanpa Dosen PA bukti yang Anda unggah belum akan sampai ke pemeriksa.'],
    ['Unggah dan Verifikasi Bukti', 'Bagaimana cara mengunggah bukti persyaratan?', 'Buka My Roadmap, pilih persyaratan, unggah berkas, tambahkan keterangan bila perlu, lalu kirim. Status berubah menjadi Menunggu Verifikasi dan Dosen PA mendapat notifikasi.'],
    ['Unggah dan Verifikasi Bukti', 'Format dan ukuran berkas apa yang diterima?', 'PDF, JPG, atau PNG dengan ukuran maksimal 10 MB. Berkas .docx atau format lain akan ditolak.'],
    ['Unggah dan Verifikasi Bukti', 'Apa arti status bukti?', '- Menunggu Verifikasi: bukti sudah terkirim dan sedang menunggu diperiksa Dosen PA. Status ini belum berarti syarat terpenuhi.\n- Disetujui: bukti diterima dan progres Anda bertambah.\n- Ditolak: bukti perlu diperbaiki; baca catatan dari Dosen PA.'],
    ['Unggah dan Verifikasi Bukti', 'Bukti saya ditolak. Apa yang harus dilakukan?', 'Baca catatan penolakan dari Dosen PA (catatan ini wajib diisi saat menolak). Perbaiki berkasnya, lalu unggah ulang pada persyaratan yang sama. Status akan kembali menjadi Menunggu Verifikasi dan Dosen PA mendapat notifikasi “Bukti perbaikan”.'],
    ['Unggah dan Verifikasi Bukti', 'Siapa saja yang bisa melihat berkas bukti saya?', 'Hanya Anda, Dosen PA Anda, dan Admin Prodi. Mahasiswa lain tidak bisa membuka bukti Anda, dan berkas hanya bisa diunduh oleh pengguna yang sedang login dengan hak akses.'],
    ['Unggah dan Verifikasi Bukti', 'Berapa lama bukti saya diverifikasi?', 'Tergantung jadwal Dosen PA. Anda akan menerima notifikasi begitu bukti disetujui atau ditolak. Jika terlalu lama, Anda bisa menghubungi Dosen PA langsung.'],
    ['AI Advisor', 'Apa yang bisa ditanyakan ke AI Advisor?', 'Pertanyaan seputar akademik: langkah berikutnya di roadmap, cara memperbaiki bukti yang ditolak, penjelasan persyaratan, dan arahan karier. AI membaca persyaratan dan status bukti milik Anda sendiri serta panduan di basis pengetahuan prodi.'],
    ['AI Advisor', 'Apakah jawaban AI Advisor bersifat resmi?', 'Tidak. AI Advisor tidak menggantikan keputusan resmi Dosen PA. Untuk kebijakan, skor minimum, atau jadwal resmi, selalu konfirmasi ke Dosen PA atau Admin Prodi.'],
    ['AI Advisor', 'Bisakah AI menyetujui bukti saya?', 'Tidak. AI hanya membaca data dan tidak bisa menyetujui bukti atau mengubah data apa pun. Verifikasi tetap dilakukan oleh Dosen PA atau admin.'],
    ['AI Advisor', 'Apakah AI bisa melihat data mahasiswa lain?', 'Tidak. Data roadmap untuk AI diambil memakai akun penanya, jadi AI hanya mengetahui data Anda sendiri.'],
    ['AI Advisor', 'Apakah riwayat chat saya tersimpan?', 'Ya, AI Advisor menyimpan riwayat percakapan Anda (60 pesan terakhir) agar bisa melanjutkan konteks.'],
    ['AI Advisor', 'AI Advisor tidak menjawab atau error.', 'Pengiriman pesan dibatasi 10 pesan per menit per pengguna. Tunggu sebentar lalu coba lagi. Selama AI bermasalah, Anda tetap bisa mencari panduan di panel basis pengetahuan di sebelahnya.'],
    ['Community', 'Apa itu Community?', 'Ruang diskusi resmi mahasiswa. Anda bisa membuat postingan diskusi atau event, berkomentar, membalas komentar, mengikuti event, dan melaporkan postingan yang tidak pantas.'],
    ['Community', 'Bagaimana cara membuat event?', 'Pilih jenis postingan event, lalu isi judul, tanggal, waktu, lokasi, dan link pendaftaran (harus diawali http:// atau https://). Tanggal wajib diisi dengan benar.'],
    ['Community', 'Apa batasan postingan?', 'Postingan maksimal 5.000 karakter, komentar maksimal 3.000 karakter, dan gambar PNG/JPG/GIF/WEBP maksimal 5 MB.'],
    ['Community', 'Kenapa ada kata di postingan saya yang berubah menjadi bintang (*)?', 'Community memiliki sensor kata kasar otomatis. Jika kata wajar ikut tersensor, laporkan ke Admin Prodi agar daftar katanya diperbaiki.'],
    ['Community', 'Bagaimana cara melaporkan postingan atau komentar?', 'Gunakan tombol Laporkan pada postingan atau komentar. Admin akan meninjau laporan; konten yang dimoderasi disembunyikan, bukan dihapus.'],
    ['Community', 'Apakah orang lain bisa memakai nama saya saat memposting?', 'Tidak. Nama dan foto penulis selalu diambil otomatis dari akun yang sedang login.'],
    ['Notifikasi dan Pencarian', 'Notifikasi apa saja yang saya terima?', 'Bukti baru dan bukti perbaikan (untuk Dosen PA), hasil verifikasi (untuk mahasiswa), komentar dan balasan pada postingan Anda, serta persyaratan baru dari admin.'],
    ['Notifikasi dan Pencarian', 'Apakah ada pengingat lewat email atau WhatsApp?', 'Belum. Saat ini notifikasi hanya tampil di dalam aplikasi.'],
    ['Notifikasi dan Pencarian', 'Apa yang bisa dicari lewat pencarian global?', 'Pencarian global membantu menemukan konten di aplikasi, seperti persyaratan dan postingan Community, dari satu kolom pencarian.'],
    ['Untuk Dosen PA', 'Bagaimana cara memverifikasi bukti mahasiswa?', 'Masuk dengan NIDN, buka Antrean Verifikasi, buka berkas, lalu pilih Disetujui atau Ditolak. Catatan wajib diisi agar mahasiswa tahu alasannya.'],
    ['Untuk Dosen PA', 'Apa yang ditampilkan di Dashboard dosen?', 'Total mahasiswa bimbingan, rata-rata progres, mahasiswa yang belum aktif, dan jumlah antrean verifikasi.'],
    ['Untuk Dosen PA', 'Bisakah saya melihat mahasiswa yang bukan bimbingan saya?', 'Tidak. Dosen PA hanya bisa melihat data dan bukti mahasiswa bimbingannya.'],
    ['Untuk Dosen PA', 'Bagaimana jika saya lupa kata sandi?', 'Gunakan fitur lupa kata sandi di tab Dosen; kode OTP dikirim ke email @uhamka.ac.id Anda. Admin tidak dapat mengatur kata sandi dosen.'],
    ['Untuk Admin Prodi', 'Apa saja yang bisa dikelola admin?', 'Kelola Roadmap (persyaratan), Data Mahasiswa (termasuk ekspor CSV dan aktivasi akun manual), Dosen PA, Laporan Progres per angkatan, Moderasi Community, Basis Pengetahuan untuk AI, dan Pengaturan akademik.'],
    ['Untuk Admin Prodi', 'Bagaimana cara menetapkan Dosen PA ke mahasiswa?', 'Buka Data Mahasiswa, pilih mahasiswa, lalu tetapkan Dosen PA. Setiap penetapan tercatat di riwayat yang tidak bisa diubah atau dihapus.'],
    ['Untuk Admin Prodi', 'Bagaimana cara menambah Dosen PA?', 'Buka menu Dosen PA, isi nama, NIDN 10 digit, dan email @uhamka.ac.id.'],
    ['Untuk Admin Prodi', 'Kenapa akun dosen tidak bisa dinonaktifkan atau dihapus?', 'Akun dosen yang masih memiliki mahasiswa bimbingan dilindungi. Pindahkan dulu mahasiswanya ke Dosen PA lain.'],
    ['Untuk Admin Prodi', 'Bagaimana cara menambah panduan untuk AI Advisor?', 'Buka Basis Pengetahuan, tambahkan judul, isi, kategori, dan kata kunci, lalu pastikan panduan berstatus aktif. Gunakan fitur Uji Pengetahuan untuk mengecek apakah panduan muncul saat dicari.'],
    ['Untuk Admin Prodi', 'Pengaturan akademik apa yang bisa diubah?', 'Semester berjalan, jadwal, lama studi, bulan wisuda, dan batas pengumpulan. Jika pengaturan kosong atau tidak valid, sistem memakai nilai bawaan (4 tahun, wisuda Agustus, batas 30 Juni).'],
    ['Bantuan', 'Ke mana saya menghubungi jika ada masalah?', 'Untuk masalah akun, penetapan Dosen PA, atau data persyaratan, hubungi Admin Prodi. Untuk pertanyaan tentang hasil verifikasi bukti, hubungi Dosen PA Anda.'],
  ];

  // Compare content, not record IDs: existing guides may have random IDs.
  // Ignore incidental whitespace only; preserve the original CSV text on insert.
  const normalize = (value) => String(value || '').replace(/\s+/g, ' ').trim();
  const keyOf = (category, title, body) => JSON.stringify([normalize(category), normalize(title), normalize(body)]);
  const existing = app.findAllRecords(knowledge);
  const keys = new Set(existing.map((record) => keyOf(record.get('category'), record.get('title'), record.get('body'))));
  const ids = new Set(existing.map((record) => record.id));
  let inserted = 0;
  let skipped = 0;
  for (const [category, title, body] of rows) {
    const key = keyOf(category, title, body);
    const id = $security.sha256('knowledge:csv-campus-companion:' + key).substring(0, 15);
    if (keys.has(key) || ids.has(id)) {
      skipped++;
      continue;
    }
    const record = new Record(knowledge);
    record.set('id', id);
    record.set('title', title);
    record.set('body', body);
    record.set('category', category);
    record.set('inactive', false);
    app.save(record);
    keys.add(key);
    ids.add(id);
    inserted++;
  }
  console.log('Impor basis pengetahuan AI CSV: ' + inserted + ' dimasukkan, ' + skipped + ' dilewati, ' + rows.length + ' diproses. Data lama dipertahankan.');
});
