# Campus Companion

> Perjalanan menuju kelulusan — platform bimbingan akademik berbasis peran untuk Program Studi Sistem dan Teknologi Informasi, FTII, UHAMKA.

Campus Companion adalah aplikasi web yang membantu mahasiswa menjejaki persyaratan kelulusan, mengunggah bukti, berkonsultasi dengan Dosen Pembimbing Akademik (PA), berdiskusi di Community, dan memanfaatkan AI Advisor. Admin Prodi mengelola roadmap, data mahasiswa, akun Dosen PA, moderasi Community, panduan AI, pengaturan akademik, dan laporan.

---

## Daftar Isi

- [Fitur Aplikasi](#fitur-aplikasi)
- [Jenis Pengguna](#jenis-pengguna)
- [Teknologi yang Digunakan](#teknologi-yang-digunakan)
- [Struktur Direktori Proyek](#struktur-direktori-proyek)
- [Panduan Instalasi dan Menjalankan Aplikasi](#panduan-instalasi-dan-menjalankan-aplikasi)
- [Konfigurasi Environment](#konfigurasi-environment)
- [PocketBase dan Database](#pocketbase-dan-database)
- [Hak Akses Pengguna](#hak-akses-pengguna)
- [Panduan Build dan Deployment](#panduan-build-dan-deployment)

---

## Fitur Aplikasi

### Mahasiswa
- **Dashboard** — sambutan, hitung mundur menuju batas sebelum sidang (berdasarkan Pengaturan Akademik), progres kelulusan, fokus berikutnya, saran AI, diskusi terbaru, dan event mendatang.
- **My Roadmap** — daftar persyaratan kelulusan, unggah/ganti/unduh bukti (PDF/JPG/PNG, maks 10 MB), status verifikasi, pengingat, dan tips; tanggal milestone akademik dihitung dari pengaturan Admin Prodi.
- **AI Advisor** — asisten AI yang memakai konteks roadmap mahasiswa dan panduan pengetahuan aktif; jawaban ditampilkan secara natural tanpa tanda kutip atau pemformatan bintang.
- **Community** — diskusi, event, komentar dan balasan bertingkat, pelaporan postingan/komentar, serta pendaftaran event.
- **Profile** — banner, statistik aktivitas, ringkasan, edit profil, dan keamanan (ganti password).

### Dosen PA
- **Dashboard** — analitik bimbingan: total mahasiswa bimbingan, pengajuan verifikasi, disetujui, ditolak, donut progres, grafik perkembangan 5 bulan, dan aktivitas terbaru.
- **Mahasiswa Bimbingan** — daftar advisee dan detail progres mahasiswa.
- **Antrean Verifikasi** — verifikasi bukti mahasiswa bimbingan (Disetujui/Ditolak beserta catatan).
- **Profile** — termasuk Bidang Keahlian.

### Admin Prodi
- **Dashboard** — kartu ringkasan berbasis database.
- **Kelola Roadmap** — CRUD persyaratan kelulusan.
- **Data Mahasiswa** — pencarian, filter, detail, dan penetapan Dosen PA.
- **Dosen PA** — manajemen akun dosen, penetapan/NIDN, dan penugasan mahasiswa per angkatan/individu; nonaktifkan akun dengan menyimpan riwayat.
- **Laporan** — statistik mahasiswa, filter angkatan, ringkasan dosen, grafik, total pendaftaran event, dan daftar perhatian mahasiswa.
- **Moderasi Community** — peninjauan laporan postingan/komentar.
- **Basis Pengetahuan** — CRUD panduan AI (aktif/nonaktif).
- **Pengaturan Akademik** — durasi studi, bulan wisuda, dan tenggat persyaratan dengan pratinjau angkatan.

### Lainnya
- Autentikasi terpisah: mahasiswa login dengan NIM, dosen dengan NIDN, admin melalui halaman `/admin`.
- Pendaftaran mandiri mahasiswa terbatas pada email kampus `@uhamka.ac.id` dengan aktivasi OTP sekali pakai.
- Pemulihan password mahasiswa via OTP email 6 digit (kedaluwarsa 10 menit, sekali pakai, maks 5 percobaan, cooldown kirim ulang 60 detik).
- Notifikasi verifikasi bukti.
- Pencarian global lintas roadmap, diskusi, event, data mahasiswa, dan menu navigasi.
- UI responsif (desktop & mobile) dengan sidebar, topbar, dan drawer.

---

## Jenis Pengguna

| Peran | Login | Deskripsi |
| --- | --- | --- |
| **Mahasiswa** | NIM + password | Mendaftar mandiri dengan email `@uhamka.ac.id` dan OTP, atau dibuat Admin Prodi. Menjejaki roadmap dan mengunggah bukti. |
| **Dosen PA** | NIDN + password | Pembimbing akademik mahasiswa; memverifikasi bukti dan memantau progres bimbingan. Akun dibuat Admin Prodi. |
| **Admin Prodi** | email + password (halaman `/admin`) | Mengelola roadmap, mahasiswa, dosen, moderasi, panduan AI, pengaturan akademik, dan laporan. |

---

## Teknologi yang Digunakan

- **Frontend**: React Router 8 (framework mode, SSR), TypeScript, Tailwind CSS, shadcn/ui (Radix UI), lucide-react, framer-motion, recharts.
- **Backend/Server**: Node.js (satu proses pada port 3000) dengan React Router; rute sumber daya `/api/*` dan WebSocket `/ws`.
- **Database**: PocketBase + SQLite (port 8090).
- **AI**: Integrated AI (model bawaan platform) melalui rute streaming `/api/integrated-ai/stream`.
- **Package manager**: bun (monorepo workspaces).
- **Font**: Fraunces & Plus Jakarta Sans (Google Fonts).

---

## Struktur Direktori Proyek

```
.
├── apps/
│   ├── web/                      # Aplikasi React Router (port 3000)
│   │   ├── server.ts            # Server Node (SSR + /api/* + /ws)
│   │   ├── react-router.config.ts
│   │   ├── vite.config.ts
│   │   ├── .env                 # Secret sisi server (lihat bagian Environment)
│   │   └── src/
│   │       ├── root.tsx         # Shell dokumen, <html lang="id">, ErrorBoundary
│   │       ├── routes.ts        # Konfigurasi rute eksplisit
│   │       ├── routes/          # Modul rute (home, login, admin, api.*)
│   │       ├── components/campus/  # Komponen UI per fitur/peran
│   │       ├── hooks/           # use-auth, use-disclosure, use-pocketbase-records, dll.
│   │       ├── lib/             # pocketbase-client, seo, api.server, intl-format, dll.
│   │       ├── styles/          # 17 file CSS terpisah (00–16)
│   │       └── index.css        # Import berurutan file styles/
│   └── pocketbase/              # PocketBase (port 8090)
│       ├── package.json
│       ├── pb_migrations/       # Migrasi skema & seed (JS)
│       └── pb_hooks/            # Hook sisi server (*.pb.js)
├── package.json                 # Monorepo root (bun workspaces)
└── README.md                    # Dokumentasi ini
```

### Rute aplikasi (`apps/web/src/routes.ts`)
- `/` — home/workspace (dashboard peran)
- `/login` — masuk & daftar mahasiswa (OTP)
- `/admin` — masuk Admin Prodi
- `/api/auth/login`, `/api/auth/admin-login`, `/api/auth/dosen-reset`, `/api/auth/student-reset`
- `/api/admin/verify-student`
- `/api/integrated-ai/stream` — streaming AI Advisor
- `/api/health` — health check
- `/sitemap.xml`, `/robots.txt`

---

## Panduan Instalasi dan Menjalankan Aplikasi

> Prasyarat: Node.js 24, bun 1.4, dan binary `pocketbase` tersedia di PATH.

1. **Install dependensi** (dari root monorepo):
   ```bash
   bun install
   ```

2. **Jalankan dalam mode pengembangan** (web + pocketbase bersamaan):
   ```bash
   npm run dev
   ```
   - Web: http://localhost:3000
   - PocketBase API: http://localhost:8090/api/
   - PocketBase dashboard: http://localhost:8090/_/

   Atau jalankan per layanan:
   ```bash
   npm run dev --prefix apps/web      # web saja
   npm run dev --prefix apps/pocketbase # pocketbase saja
   ```

3. **Typecheck & lint**:
   ```bash
   npm run typecheck --prefix apps/web
   npm run lint --prefix apps/web
   ```

---

## Konfigurasi Environment

- File `apps/web/.env` menyimpan **secret sisi server** yang dibaca oleh loader/action/resource route melalui `process.env.NAME`. File ini **tidak** boleh diberi prefix `VITE_` (nilai dengan prefix `VITE_` akan ikut ke bundle browser).
- Pemuatan env dilakukan oleh Node via `--env-file-if-exists=.env` pada skrip `dev`/`start`; **jangan** menambahkan `dotenv`.
- `apps/pocketbase` memakai `PB_ENCRYPTION_KEY` (lihat `package.json` skrip pocketbase).
- Kredensial AI (Integrated AI) disediakan dan dikelola platform — tidak perlu kunci provider (OpenAI/Azure/Gemini) dari pengguna.
- **Jangan menyimpan password, token, atau API key di dalam README, kode sumber, atau chat.**

---

## PocketBase dan Database

PocketBase berjalan pada port 8090 dengan penyimpanan SQLite di `apps/pocketbase/pb_data/` (otomatis di-generate, terabaikan oleh git).

### Koleksi aplikasi (berdasarkan skema saat ini)
- **users** (auth) — akun dengan peran `mahasiswa` | `dosen` | `admin`; field: `name`, `nim`, `nidn`, `angkatan`, `pa` (relasi ke users), `program_studi`, `bidang_keahlian`, `bio`, `avatar`, `disabled`, `verified`.
- **requirements** — persyaratan kelulusan (`title`, `category`, `description`, `deadline`, `order`).
- **evidence** — bukti mahasiswa (`owner`, `requirement`, `file`, `status`, `note`, `student_note`); status: `Menunggu Verifikasi` | `Disetujui` | `Ditolak`.
- **knowledge** — panduan AI (`title`, `body`, `category`, `keywords`, `inactive`).
- **settings** — pengaturan akademik (`semester`, `verification_required`, `schedule`, `study_years`, `graduation_month`, `deadline_day`, `deadline_month`).
- **posts** — diskusi/event Community (`owner`, `body`, `kind`, `title`, `category`, `event_*`, `image`, `moderation_hidden`).
- **replies** — komentar/balasan (`owner`, `post`, `body`, `parent_reply`).
- **event_participations** — pendaftaran event (`owner`, `post`); unik per (owner, post).
- **post_reports** — laporan moderasi (`owner`, `post`, `reason`, `status`, `resolution`, `moderator`, `reply`).
- **notifications** — notifikasi pengguna (`owner`, `body`, `read`, `link`).
- **pa_assignment_history** — riwayat penugasan Dosen PA (admin-only).
- **student_resets** — catatan OTP pemulihan password mahasiswa (superuser-only).
- **_integratedAiMessages** / **_integratedAiImages** — penyimpanan riwayat AI (infrastruktur platform).

### Migrasi & Hook
- **Migrasi** berada di `apps/pocketbase/pb_migrations/*.js` dan dijalankan otomatis oleh PocketBase saat restart (JSVM, bukan Node). Setiap `migrate((app) => {...}, (app) => {...})` memiliki callback `up`/`down`.
- **Hook** sisi server di `apps/pocketbase/pb_hooks/*.pb.js` menangani validasi pendaftaran, OTP, verifikasi bukti, moderasi Community, profil, manajemen admin, notifikasi, dan branding email.
- PocketBase menyediakan mailer bawaan (`$app.newMailClient().send()`) untuk email OTP, verifikasi, dan notifikasi — tanpa layanan SMTP eksternal.
- Klien web: `apps/web/src/lib/pocketbase-client.ts` (endpoint `/hcgi/platform`).

---

## Hak Akses Pengguna

Otorisasi ditegakkan oleh **aturan akses (list/view/create/update/delete) pada tiap koleksi PocketBase**, didukung hook sisi server. Ringkasan:

- **Mahasiswa**: membaca/mengunggah bukti miliknya sendiri; berinteraksi di Community (postingan/komentar miliknya); melihat persyaratan, pengaturan, dan panduan aktif. Tidak dapat menetapkan peran atau Dosen PA.
- **Dosen PA**: melihat dan memverifikasi bukti mahasiswa bimbingannya (`owner.pa = @request.auth.id`); melihat profil mahasiswa bimbingan; tidak dapat mengubah peran/NIM/NIDN miliknya sendiri.
- **Admin Prodi**: akses penuh CRUD pada requirements, knowledge, settings, users; manajemen akun dosen & mahasiswa; moderasi Community; laporan lintas pengguna.
- **Pendaftaran mandiri** terbatas pada email `@uhamka.ac.id` dan selalu dipaksa ke peran `mahasiswa`; peran `dosen`/`admin` hanya dapat dibuat Admin Prodi.
- **Login**: mahasiswa memakai NIM, dosen memakai NIDN (divalidasi sisi server); admin melalui `/admin`. Akun yang belum terverifikasi tidak dapat login dengan password hingga aktivasi OTP.
- Koleksi `_superusers` dikelola oleh Hostinger dan **tidak boleh** dibaca/diubah oleh kode aplikasi.

---

## Panduan Build dan Deployment

### Build produksi
```bash
npm run build --prefix apps/web
```
Menghasilkan build SSR di `dist/apps/web`.

### Menjalankan hasil build
```bash
npm run start --prefix apps/web      # web (PORT=3000)
npm run start --prefix apps/pocketbase # pocketbase (membaca /data)
```

### Catatan deployment
- Server web adalah satu proses Node (`apps/web/server.ts`) yang melayani SSR, rute `/api/*`, dan WebSocket `/ws`.
- PocketBase di-hosting terpisah pada port 8090; di lingkungan hosted membaca data dari `/data`.
- `public/sitemap.xml`, `public/robots.txt`, dan `public/llms.txt` dihasilkan oleh platform saat publish — **jangan** ditulis atau di-generate manual.
- Migrasi PocketBase berjalan ulang pada database publik saat publish; perubahan data harus merujuk record yang sama di kedua lingkungan (id seed stabil, NIM/NIDN, atau nilai lama yang diperbaiki migrasi yang sama).
- Preview dan situs publik menjalankan database PocketBase terpisah; record disalin saat publish pertama, lalu dikelola independen.

---

## Catatan

Dokumentasi ini disusun berdasarkan pemeriksaan struktur folder, kode sumber, skema PocketBase, dan konfigurasi proyek Campus Companion. Tidak memuat kredensial, data pribadi, atau isi database produksi.
