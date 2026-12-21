import { useState, type FormEvent } from 'react';
import { PROGRAM_STUDI } from '@/lib/program-studi';
import { isValidAngkatan, angkatanValidationMessage } from '@/lib/student-academic-validation';
import type { RecordModel } from 'pocketbase';
import { Copy, UserPlus } from 'lucide-react';
import { pocketbaseClient as pb } from '@/lib/pocketbase-client';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';

/** Kata sandi awal acak: 10 karakter, pasti berisi huruf dan angka, tanpa huruf yang mirip (l/1, O/0). */
function generatePassword(): string {
  const letters = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ';
  const digits = '23456789';
  const all = letters + digits;
  const pick = (set: string) => set[crypto.getRandomValues(new Uint32Array(1))[0] % set.length];
  const chars = [pick(letters), pick(digits), ...Array.from({ length: 8 }, () => pick(all))];
  return chars.sort(() => crypto.getRandomValues(new Uint32Array(1))[0] - 2 ** 31).join('');
}

type Created = { name: string; nim: string; email: string; password: string; emailSent: boolean };

/**
 * Admin Prodi menambahkan akun mahasiswa yang tidak bisa mendaftar sendiri.
 * Server (campus-signup.pb.js) otomatis menandai akun buatan admin sebagai
 * terverifikasi, menolak NIM ganda, dan memeriksa Dosen PA.
 */
export function AdminAddStudent({ lecturers, onCreated }: { lecturers: RecordModel[]; onCreated: () => void }) {
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [created, setCreated] = useState<Created | null>(null);
  const [copied, setCopied] = useState(false);
  const active = lecturers.filter(l => !l.disabled);

  function reset(nextOpen: boolean) {
    setOpen(nextOpen);
    setError(''); setCreated(null); setCopied(false);
    setPassword(nextOpen ? generatePassword() : '');
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const d = new FormData(event.currentTarget);
    const name = String(d.get('name') || '').trim();
    const nim = String(d.get('nim') || '').trim();
    const email = String(d.get('email') || '').trim().toLowerCase();
    const angkatan = String(d.get('angkatan') || '');
    const pa = String(d.get('pa') || '');
    const programStudi = String(d.get('program_studi') || '');
    const sendLink = d.has('sendLink');
    setError('');
    if (!name || !nim || !email) { setError('Nama, NIM, dan email wajib diisi.'); return; }
    if (!PROGRAM_STUDI.includes(programStudi as (typeof PROGRAM_STUDI)[number])) { setError('Pilih program studi terlebih dahulu.'); return; }
    if (!isValidAngkatan(angkatan)) { setError(angkatanValidationMessage()); return; }
    if (password.length < 8 || !/[a-zA-Z]/.test(password) || !/\d/.test(password)) { setError('Kata sandi awal minimal 8 karakter, berisi huruf dan angka.'); return; }

    setBusy(true);
    try {
      await pb.collection('users').create({
        name, nim, email, angkatan, program_studi: programStudi, role: 'mahasiswa', password, passwordConfirm: password,
        ...(pa && { pa }),
      });
      let emailSent = false;
      if (sendLink) {
        try { await pb.collection('users').requestPasswordReset(email); emailSent = true; } catch { /* akun tetap dibuat */ }
      }
      setCreated({ name, nim, email, password, emailSent });
      onCreated();
    } catch (err) {
      const pbError = err as { response?: { message?: string; data?: Record<string, { code?: string; message?: string }> } };
      const fields = pbError.response?.data || {};
      if (fields.email?.code === 'validation_not_unique') setError('Email ini sudah terdaftar di akun lain.');
      else if (fields.email) setError('Format email tidak valid.');
      else if (Object.keys(fields).length) setError(Object.entries(fields).map(([field, detail]) => `${field}: ${detail.message || 'tidak valid'}`).join(' · '));
      else setError(pbError.response?.message || 'Akun mahasiswa gagal dibuat. Coba lagi.');
    } finally {
      setBusy(false);
    }
  }

  async function copyLogin() {
    if (!created) return;
    const text = `Akun Campus Companion\nNama: ${created.name}\nNIM: ${created.nim}\nKata sandi awal: ${created.password}\nMasuk di tab Mahasiswa dengan NIM dan kata sandi ini, lalu segera ganti kata sandi di menu Profile.`;
    try { await navigator.clipboard.writeText(text); setCopied(true); } catch { setCopied(false); }
  }

  return <>
    <button className="button admin-outline" onClick={() => reset(true)}><UserPlus size={16} /> Tambah mahasiswa</button>
    <Dialog open={open} onOpenChange={reset}>
      <DialogContent className="admin-add-student">
        <DialogHeader>
          <DialogTitle>{created ? 'Akun mahasiswa dibuat' : 'Tambah akun mahasiswa'}</DialogTitle>
          <DialogDescription>
            {created ? 'Berikan data masuk berikut kepada mahasiswa. Kata sandi tidak dapat dilihat lagi setelah jendela ini ditutup.'
              : 'Untuk mahasiswa yang tidak bisa mendaftar sendiri. Akun langsung aktif tanpa perlu kode OTP.'}
          </DialogDescription>
        </DialogHeader>

        {created ? <div className="pa-form">
          <dl className="admin-info">
            <div><dt>Nama</dt><dd>{created.name}</dd></div>
            <div><dt>NIM (untuk login)</dt><dd>{created.nim}</dd></div>
            <div><dt>Email</dt><dd>{created.email}</dd></div>
            <div><dt>Kata sandi awal</dt><dd><strong>{created.password}</strong></dd></div>
          </dl>
          {created.emailSent && <p className="success">Tautan untuk mengatur kata sandi sendiri juga sudah dikirim ke email mahasiswa.</p>}
          <p>Mahasiswa masuk di tab <b>Mahasiswa</b> memakai NIM dan kata sandi ini, lalu sebaiknya langsung mengganti kata sandi di menu Profile.</p>
          <div className="add-student-actions"><button type="button" className="button primary" onClick={() => void copyLogin()}><Copy size={15} /> {copied ? 'Tersalin' : 'Salin data masuk'}</button>
          <button type="button" className="button light" onClick={() => reset(true)}>Tambah mahasiswa lain</button></div>
        </div>

          : <form className="pa-form" onSubmit={submit}>
              <label>Nama lengkap<input name="name" required maxLength={255} placeholder="Nama sesuai data kampus" /></label>
            <div className="add-student-row">
              <label>NIM<input name="nim" required maxLength={40} placeholder="NIM mahasiswa" /></label>
              <label>Program studi<select name="program_studi" required defaultValue=""><option value="" disabled>Pilih program studi</option>{PROGRAM_STUDI.map(prodi => <option key={prodi} value={prodi}>{prodi}</option>)}</select></label>
            </div>
            <div className="add-student-row">
              <label>Angkatan<input name="angkatan" required inputMode="numeric" maxLength={4} pattern="[0-9]{4}" title="Angkatan harus tepat 4 angka, dari 2000 sampai tahun depan." placeholder="Contoh: 2024" /></label>
              <label>Email<input name="email" type="email" required placeholder="nama@uhamka.ac.id" /></label>
            </div>
            <label>Dosen PA (opsional)<select name="pa" defaultValue=""><option value="">Tetapkan nanti</option>{active.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}</select></label>
            <label>Kata sandi awal
              <span className="add-student-password">
                <input value={password} onChange={e => setPassword(e.target.value)} required minLength={8} autoComplete="off" />
                <button type="button" className="button light" onClick={() => setPassword(generatePassword())}>Buat ulang</button>
              </span>
            </label>
            <label className="checkbox-label"><input type="checkbox" name="sendLink" />Kirim juga tautan atur kata sandi ke email mahasiswa</label>
            {error && <p className="error" role="alert">{error}</p>}
            <button className="button primary" disabled={busy}>{busy ? 'Menyimpan…' : 'Buat akun mahasiswa'}</button>
          </form>}
      </DialogContent>
    </Dialog>
  </>;
}