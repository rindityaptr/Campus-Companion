# Kontribusi Anggota — Campus Companion

Kelompok Campus Companion · Seminar Capstone Project · Program Studi Sistem dan Teknologi Informasi, FTII UHAMKA
Dosen pengampu: Dr. Ir. Mohammad Givi Efgivia, M.Kom.

## Catatan tentang riwayat Git

Aplikasi dikembangkan di Hostinger AI Builder (Horizons), yang tidak menyimpan riwayat Git. Repositori ini dibuat pada 21 Desember 2026 dengan commit awal berisi kode versi 135, yaitu kode yang dikumpulkan untuk penilaian.

Hanya ketua kelompok yang memiliki akun GitHub. Karena itu, seluruh commit di repositori ini dibuat dari akun ketua. Commit tersebut **tidak** menunjukkan bahwa ketua mengerjakan semua bagian. Kontribusi setiap anggota dicatat di bawah ini berdasarkan dokumen yang dikumpulkan, bukan berdasarkan riwayat commit.

Disusun oleh ketua kelompok (Rinditya Putri Maulana) dari sumber berikut:
- **[I]** Dokumen Identitas Kelompok, bagian "Anggota dan Pembagian Peran" (folder 00).
- **[S]** Naskah scoping review, bagian "Author Contributions" (folder 07).
- **[R]** Tangkapan layar rapat daring Google Meet, 21 Desember 2026, 14.05–14.11 WIB (folder 09).

## Kontribusi per anggota

### Rinditya Putri Maulana — 2303045040 (Ketua) · Perancangan Aplikasi
- **[I]** Analisis kebutuhan, user flow, wireframe, dan desain antarmuka halaman mahasiswa (Home, My Roadmap, Community, Profile), Dosen PA (Dashboard, Mahasiswa Bimbingan, Antrean Verifikasi), dan Admin.
- **[S]** Konseptualisasi, metodologi, validasi, review dan penyuntingan naskah.
- **[R]** Membagikan layar pratinjau halaman login dan ringkasan perbaikan kode.
- Membuat repositori ini dan commit awal versi 135.

### Anita Rahayu — 2303045012 · AI
- **[I]** AI Advisor berbasis Integrated AI dengan pencarian panduan BM25, pengelolaan basis pengetahuan AI, dan saran harian AI.
- **[S]** Investigasi (kuesioner kebutuhan), kurasi data, validasi, review dan penyuntingan naskah.
- **[R]** Menyelenggarakan rapat; menguji AI Advisor dengan akun mahasiswa.

### Saniya Atmariani Setyowati — 2303045030 · Database
- **[I]** Struktur basis data PocketBase/SQLite (13 koleksi), relasi antarkoleksi, serta data awal roadmap dan pengaturan akademik.
- **[S]** Konseptualisasi, metodologi, investigasi (pencarian, penyaringan, dan charting data), analisis formal, penulisan draf.
- **[R]** Menunjukkan data koleksi `_integratedAiMessages` dan hook aturan kata sandi (`campus-password-rule.pb.js`).

### Nisya Putri Rahmadani — 2303045005 · Keamanan
- **[I]** Verifikasi email OTP, hash password, mitigasi CSRF (sesi lewat header Authorization, tanpa cookie), rate limit dan batas percobaan login, hak akses admin, sensor kata kasar.
- **[S]** Perangkat lunak (prototipe Campus Companion), investigasi (kuesioner kebutuhan), visualisasi, penulisan draf.
- **[R]** Keamanan: peninjauan perbaikan aspek keamanan aplikasi.

## Pemetaan peran ke berkas kode

Pemetaan ini menunjukkan bagian kode yang sesuai dengan tanggung jawab tiap anggota. Pemetaan ini bukan catatan siapa yang mengetik setiap baris.

| Peran | Berkas utama |
|---|---|
| Perancangan Aplikasi | `apps/web/src/routes/`, `apps/web/src/components/campus/` (halaman dan komponen antarmuka) |
| AI | `apps/web/src/routes/api.integrated-ai.stream.ts`, `apps/web/src/lib/advisor-*.ts`, `apps/pocketbase/pb_hooks/campus-ai-censor.pb.js` |
| Database | `apps/pocketbase/pb_migrations/` |
| Keamanan | `apps/pocketbase/pb_hooks/campus-password-rule.pb.js`, `campus-otp-limits.pb.js`, `campus-signup.pb.js`, `student-reset-otp.pb.js`, `apps/web/src/routes/api.auth.*` |
