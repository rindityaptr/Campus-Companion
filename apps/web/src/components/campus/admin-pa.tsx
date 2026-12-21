import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import type { RecordModel } from 'pocketbase';
import { pocketbaseClient as pb } from '@/lib/pocketbase-client';
import { usePocketbaseRecords } from '@/hooks/use-pocketbase-records';
import { formatDate } from '@/lib/intl-format';
import { useConfirm } from '@/components/campus/confirm-dialog';

type Props = { students: RecordModel[]; evidence: RecordModel[]; loading: boolean; error: boolean; reload: () => void };

export function AdminPa({ students, evidence, loading, error, reload }: Props) {
  const confirm = useConfirm();
  const [message, setMessage] = useState(''); const [failed, setFailed] = useState(false); const [busy, setBusy] = useState(false); const [editing, setEditing] = useState('');
  const history = usePocketbaseRecords('pa_assignment_history', { sort: '-created', perPage: 20 });
  const lecturers = students.filter(s => s.role === 'dosen'); const active = lecturers.filter(s => !s.disabled); const learners = students.filter(s => s.role === 'mahasiswa');
  const years = Array.from(new Set(learners.map(s => String(s.angkatan || '')).filter(Boolean))).sort().reverse();
  const editingRecord = lecturers.find(l => l.id === editing);
  function feedback(text: string, isError = false) { setMessage(text); setFailed(isError); }
  const paName = (id: unknown) => !id ? 'Belum ditetapkan' : lecturers.find(l => l.id === id)?.name || 'Dosen (akun dihapus)';
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const form = event.currentTarget; const data = new FormData(form); const name = String(data.get('name') || '').trim(); const nidn = String(data.get('nidn') || '').trim(); const email = String(data.get('email') || '').trim().toLowerCase();
    if (!name || !/^\d{10}$/.test(nidn) || !/^[^@\s]+@uhamka\.ac\.id$/.test(email)) { feedback('Isi nama, NIDN 10 angka, dan email kampus @uhamka.ac.id yang valid.', true); return; }
    if (lecturers.some(l => l.nidn === nidn && l.id !== editing)) { feedback('NIDN sudah digunakan akun dosen lain.', true); return; }
    setBusy(true); feedback('');
    try {
      if (editing) { await pb.collection('users').update(editing, { name, nidn, email }); setEditing(''); feedback('Data dosen berhasil diperbarui.'); }
      else {
        const password = crypto.randomUUID().replaceAll('-', '');
        await pb.collection('users').create({ name, nidn, email, role: 'dosen', password, passwordConfirm: password }); try { await pb.collection('users').requestPasswordReset(email); feedback('Akun dibuat. Tautan pengaturan kata sandi diminta melalui email.'); } catch { feedback('Akun dibuat, tetapi tautan sandi gagal dikirim. Gunakan tombol kirim ulang.', true); } form.reset();
      }
      reload();

    } catch (err: unknown) {
      console.error('[ADMIN PA] Gagal membuat akun dosen:', err);

      const pbError = err as {
        response?: {
          message?: string;
          data?: Record<string, { message?: string }>;
        };
        message?: string;
      };

      const fieldErrors = Object.entries(
        pbError.response?.data || {}
      )
        .map(([field, detail]) => `${field}: ${detail.message || 'Tidak valid'}`)
        .join(' | ');

      const errorMessage =
        fieldErrors ||
        pbError.response?.message ||
        pbError.message ||
        'Terjadi kesalahan yang tidak diketahui.';

      feedback(`${editing ? 'Akun dosen gagal diperbarui' : 'Akun dosen gagal dibuat'}: ${errorMessage}`, true);
    } finally {
      setBusy(false);
    }
  }
  async function assign(event: FormEvent<HTMLFormElement>) { event.preventDefault(); const form = event.currentTarget; const d = new FormData(form); const year = String(d.get('angkatan') || ''); const pa = String(d.get('pa') || ''); const only = d.has('only'); const candidates = learners.filter(s => s.angkatan === year && (!only || !s.pa) && s.pa !== pa); if (!candidates.length) { feedback('Tidak ada mahasiswa yang perlu ditetapkan pada angkatan tersebut.', true); return; } if (!only && !(await confirm({ title: `Perbarui Dosen PA untuk ${candidates.length} mahasiswa?`, description: `Seluruh mahasiswa pada angkatan ${year} akan diubah Dosen PA-nya. Tindakan ini dapat memengaruhi verifikasi bukti.`, confirmLabel: 'Ya, Perbarui', variant: 'warning' }))) return; setBusy(true); feedback(''); let updated = 0; try { for (const s of candidates) { await pb.collection('users').update(s.id, { pa }, { requestKey: null }); updated++; } feedback(`Dosen PA ditetapkan untuk ${updated} mahasiswa.`); } catch { feedback(`Penetapan terhenti. ${updated} dari ${candidates.length} mahasiswa berhasil diperbarui.`, true); } finally { setBusy(false); reload(); void history.reload(); } }
  async function toggle(lecturer: RecordModel) { const assigned = learners.filter(s => s.pa === lecturer.id).length; if (!lecturer.disabled && assigned) { feedback(`Pindahkan ${assigned} mahasiswa bimbingan sebelum menonaktifkan dosen.`, true); return; } if (!(await confirm({ title: `${lecturer.disabled ? 'Aktifkan kembali' : 'Nonaktifkan'} akun ${lecturer.name}?`, description: 'Riwayat bimbingan dan data dosen tetap disimpan. Akun yang dinonaktifkan tidak dapat masuk.', confirmLabel: lecturer.disabled ? 'Ya, Aktifkan' : 'Ya, Nonaktifkan', variant: lecturer.disabled ? 'default' : 'warning' }))) return; setBusy(true); try { await pb.collection('users').update(lecturer.id, { disabled: !lecturer.disabled }); feedback(lecturer.disabled ? 'Akun dosen diaktifkan.' : 'Akun dosen dinonaktifkan.'); reload(); } catch { feedback('Status akun tidak dapat diperbarui.', true); } finally { setBusy(false); } }
  async function reset(lecturer: RecordModel) { if (!lecturer.email) { feedback('Email dosen tidak tersedia.', true); return; } setBusy(true); try { await pb.collection('users').requestPasswordReset(lecturer.email); feedback('Permintaan tautan pengaturan kata sandi dikirim.'); } catch { feedback('Tautan tidak dapat dikirim. Coba lagi.', true); } finally { setBusy(false); } }
  async function removeLecturer(lecturer: RecordModel) {
    const assigned = learners.filter(s => s.pa === lecturer.id).length;
    if (assigned) { feedback(`Pindahkan ${assigned} mahasiswa bimbingan ${lecturer.name || 'dosen ini'} ke dosen lain sebelum menghapus akun.`, true); return; }
    if (!(await confirm({ title: `Hapus akun ${lecturer.name || 'dosen'}?`, description: 'Akun dosen akan dihapus permanen dan tidak bisa masuk lagi. Postingan dan komentar dosen di Community ikut terhapus. Riwayat penetapan PA tetap tersimpan. Jika hanya ingin memblokir sementara, gunakan Nonaktifkan.', confirmLabel: 'Ya, Hapus Permanen' }))) return;
    setBusy(true);
    try { await pb.collection('users').delete(lecturer.id); if (editing === lecturer.id) setEditing(''); feedback('Akun dosen berhasil dihapus.'); reload(); void history.reload(); }
    catch (err) { const pbError = err as { response?: { message?: string } }; feedback(pbError.response?.message || 'Akun dosen tidak dapat dihapus. Coba lagi.', true); }
    finally { setBusy(false); }
  }
  return <div className="admin-page admin-pa"><div className="admin-heading"><div><h1>Dosen Pembimbing Akademik</h1><p>Kelola akun dosen dan tetapkan Dosen PA. Dosen PA memverifikasi bukti persyaratan mahasiswa bimbingannya.</p></div></div>{message && <p className={failed ? 'error' : 'success'} role="status">{message}</p>}{error && <p className="error" role="alert">Data dosen atau mahasiswa tidak dapat dimuat.</p>}
    <div className="pa-layout"><div><section className="admin-table-card pa-list"><h2>Daftar dosen</h2>{!loading && !error && learners.some(s => !s.pa) && <div className="pa-alert">{learners.filter(s => !s.pa).length} mahasiswa belum memiliki Dosen PA. <Link to="/?tab=students">Lihat mahasiswa →</Link></div>}
      <div className="pa-lecturers">{lecturers.map(l => {
        const assigned = learners.filter(s => s.pa === l.id); const waiting = evidence.filter(e => e.status === 'Menunggu Verifikasi' && assigned.some(s => s.id === e.owner)).length; const initials = String(l.name || 'D').replace(/^(dr|prof|ir)\.?\s+/i, '').split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase(); return <article key={l.id} className={`pa-lecturer${l.disabled ? ' is-disabled' : ''}${editing === l.id ? ' is-editing' : ''}`}>
          <div className="pa-lecturer-main"><span className="pa-avatar" aria-hidden="true">{initials || 'D'}</span><div className="pa-lecturer-info"><strong>{l.name || 'Dosen'}{l.disabled && <em className="pa-inactive-badge">Nonaktif</em>}</strong><small>NIDN {l.nidn || '—'}</small><small className="pa-email" title={l.email || ''}>{l.email || 'Email tidak tersedia'}</small></div>
            <div className="pa-lecturer-stats"><span><b>{assigned.length}</b>Bimbingan</span><span className={waiting ? 'is-waiting' : ''}><b>{waiting}</b>Menunggu verifikasi</span></div></div>
          <div className="pa-actions"><button onClick={() => setEditing(l.id)}>Edit</button><button onClick={() => void reset(l)} disabled={busy}>Kirim ulang sandi</button><span className="pa-actions-gap" /><button className="admin-delete" onClick={() => void toggle(l)} disabled={busy}>{l.disabled ? 'Aktifkan' : 'Nonaktifkan'}</button><button className="admin-delete" onClick={() => void removeLecturer(l)} disabled={busy} title={assigned.length ? 'Pindahkan mahasiswa bimbingan terlebih dahulu' : 'Hapus akun dosen'}>Hapus</button></div>
        </article>
      })}</div>
      {!lecturers.length && <p className="admin-empty">{loading ? 'Memuat dosen…' : error ? 'Data tidak tersedia.' : 'Belum ada akun dosen.'}</p>}</section>
      <section className="admin-table-card pa-history"><h2>Riwayat penetapan PA</h2><p>Perubahan penetapan baru dicatat tanpa mengubah bukti mahasiswa.</p>{history.error ? <p className="error">Riwayat tidak dapat dimuat.</p> : history.isLoading ? <p>Memuat riwayat…</p> : history.records.length ? history.records.map(h => <div className="pa-history-row" key={h.id}><span><strong>{h.student_name || 'Mahasiswa'}</strong><small>{paName(h.previous_pa)} → {paName(h.new_pa)}</small><small>Oleh {students.find(s => s.id === h.actor)?.name || 'Admin'}</small></span><small>{h.created ? formatDate(h.created, { locale: 'id-ID', dateStyle: 'medium' }) : '—'}</small></div>) : <p>Belum ada perubahan yang tercatat.</p>}{history.totalPages > 1 && <div className="pa-actions pa-history-pagination"><button disabled={history.page <= 1 || history.isLoading} onClick={() => history.setPage(history.page - 1)}>Sebelumnya</button><span>Halaman {history.page} dari {history.totalPages}</span><button disabled={history.page >= history.totalPages || history.isLoading} onClick={() => history.setPage(history.page + 1)}>Berikutnya</button></div>}</section></div>
      <div><section className="admin-table-card pa-form"><h2>{editing ? 'Edit akun dosen' : 'Tambah akun dosen'}</h2><form onSubmit={save} key={editing || 'new'}><label>Nama lengkap & gelar<input name="name" defaultValue={editingRecord?.name || ''} required maxLength={255} /></label><label>NIDN<input name="nidn" defaultValue={editingRecord?.nidn || ''} required inputMode="numeric" pattern="[0-9]{10}" title="NIDN harus terdiri dari 10 angka" /></label><label>Email kampus<input name="email" type="email" defaultValue={editingRecord?.email || ''} placeholder="nama@uhamka.ac.id" required /></label><p>Kata sandi diatur dosen melalui tautan email, bukan disimpan di halaman ini.</p><button className="button primary" disabled={busy || error || loading}>{busy ? 'Menyimpan…' : editing ? 'Simpan perubahan' : 'Buat akun dosen'}</button>{editing && <button type="button" className="text-button" onClick={() => setEditing('')}>Batal mengedit</button>}</form></section>
        <section className="admin-table-card pa-form"><h2>Tetapkan per angkatan</h2><form onSubmit={assign}><label>Dosen PA<select name="pa" required defaultValue=""><option value="" disabled>Pilih dosen aktif</option>{active.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}</select></label><label>Angkatan<select name="angkatan" required defaultValue=""><option value="" disabled>Pilih angkatan</option>{years.map(y => <option key={y} value={y}>{y}</option>)}</select></label><label className="checkbox-label"><input type="checkbox" name="only" defaultChecked />Hanya mahasiswa yang belum punya Dosen PA</label><button className="button primary" disabled={busy || error || loading || !active.length || !years.length}>Tetapkan</button><Link className="admin-inline-link" to="/?tab=students">Tetapkan per mahasiswa →</Link></form></section></div></div></div>;
}