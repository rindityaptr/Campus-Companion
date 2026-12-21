import { useEffect, useState, type FormEvent } from 'react';
import type { RecordModel } from 'pocketbase';
import { usePocketbaseRecords } from '@/hooks/use-pocketbase-records';
import { useAuth } from '@/hooks/use-auth';
import { ProfileSecurity } from '@/components/campus/profile-security';
import { academicSettings, calculateAcademic, MONTHS, semesterLabel } from '@/lib/academic-calculation';
import '@/components/campus/admin-settings.css';

function SettingsForm({ record, update }: { record: RecordModel; update: (id: string, data: Record<string, unknown>) => Promise<RecordModel> }) {
 const [busy, setBusy] = useState(false);
 const [message, setMessage] = useState('');
 const saved = academicSettings(record);
 async function save(event: FormEvent<HTMLFormElement>) {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  const data = { study_years: Number(form.get('study_years')), graduation_month: Number(form.get('graduation_month')), deadline_day: Number(form.get('deadline_day')), deadline_month: Number(form.get('deadline_month')) };
  if (!Number.isInteger(data.study_years) || data.study_years < 1 || data.study_years > 20 || !Number.isInteger(data.deadline_day) || data.deadline_day < 1 || data.deadline_day > 31 || !Number.isInteger(data.graduation_month) || data.graduation_month < 1 || data.graduation_month > 12 || !Number.isInteger(data.deadline_month) || data.deadline_month < 1 || data.deadline_month > 12) {
   setMessage('Periksa lama studi, tanggal, dan bulan yang dipilih.'); return;
  }
  setBusy(true); setMessage('');
  try { await update(record.id, data); }
  catch { setMessage('Pengaturan tidak dapat disimpan. Silakan coba lagi.'); }
  finally { setBusy(false); }
 }
 return <form onSubmit={save}>
  <div className="academic-fields"><div><label htmlFor="study-years">Lama studi normal</label><input id="study-years" name="study_years" type="number" min="1" max="20" step="1" defaultValue={saved.study_years} required/><small className="academic-hint">Dalam tahun. Contoh: 4 untuk S1, 3 untuk D3.</small></div>
  <div><label htmlFor="graduation-month">Perkiraan bulan kelulusan</label><select id="graduation-month" name="graduation_month" defaultValue={saved.graduation_month}>{MONTHS.map((month, i)=><option key={month} value={i+1}>{month}</option>)}</select><small className="academic-hint">Biasanya bulan wisuda.</small></div></div>
  <div className="academic-deadline-field"><label htmlFor="deadline-day">Batas penyelesaian semua persyaratan (sebelum sidang skripsi)</label><div className="academic-deadline-inputs"><input id="deadline-day" name="deadline_day" type="number" min="1" max="31" step="1" defaultValue={saved.deadline_day} required/><select aria-label="Bulan batas penyelesaian" name="deadline_month" defaultValue={saved.deadline_month}>{MONTHS.map((month, i)=><option key={month} value={i+1}>{month}</option>)}</select></div><small className="academic-hint">Berlaku di tahun terakhir studi. Kalau tanggalnya tidak ada di bulan itu (misalnya 31 Februari), otomatis memakai tanggal terakhir bulan tersebut.</small></div>
  {message&&<p className="error" role="alert">{message}</p>}
  <div className="academic-actions"><button className="button primary" disabled={busy}>{busy?'Menyimpan…':'Simpan Pengaturan'}</button></div>
 </form>;
}

export function AdminSettings() {
 const { user } = useAuth();
 const settings = usePocketbaseRecords('settings', { enabled: true, realtime: true, sort: 'created,id' });
 const [now, setNow] = useState<number | null>(null);
 const [savedMessage, setSavedMessage] = useState('');
 useEffect(() => { setNow(Date.now()); const timer = window.setInterval(() => setNow(Date.now()), 60000); return () => window.clearInterval(timer); }, []);
 const record = settings.records[0];
 const example = record ? calculateAcademic('2023', academicSettings(record), now) : null;
 async function update(id: string, data: Record<string, unknown>) {
  setSavedMessage('');
  const updated = await settings.update(id, data);
  setSavedMessage('Pengaturan berhasil disimpan.');
  return updated;
 }
 return <div className="admin-page academic-settings"><h1>Pengaturan Akademik</h1><p className="academic-settings-intro">Aturan ini dipakai untuk menghitung semester, batas penyelesaian persyaratan, dan perkiraan kelulusan setiap mahasiswa berdasarkan angkatannya.</p>
 {settings.isLoading && !record ? <p role="status">Memuat pengaturan…</p> : settings.error ? <p className="error" role="alert">Pengaturan tidak dapat dimuat. Silakan muat ulang halaman.</p> : !record ? <p className="error" role="alert">Data pengaturan belum tersedia. Silakan hubungi pengelola sistem.</p> : <><section className="academic-settings-card"><h2>Aturan Perhitungan</h2><p>Perubahan langsung berlaku di halaman My Roadmap semua mahasiswa.</p><SettingsForm key={`${record.id}-${record.study_years}-${record.graduation_month}-${record.deadline_day}-${record.deadline_month}`} record={record} update={update}/>{savedMessage&&<p className="success" role="status">{savedMessage}</p>}</section>
 <section className="academic-settings-card"><h2>Contoh Hasil Perhitungan</h2><p>Untuk mahasiswa angkatan 2023, berdasarkan pengaturan yang tersimpan saat ini:</p><div className="academic-result-grid"><div className="academic-result"><small>Semester sekarang</small><strong>{example ? semesterLabel(example.semester, example.totalSemesters) : '—'}</strong></div><div className="academic-result"><small>Batas sebelum sidang</small><strong>{example?.deadline || '—'}</strong></div><div className="academic-result"><small>Perkiraan kelulusan</small><strong>{example?.graduation || '—'}</strong></div></div><p className="academic-period-note">Semester ganjil dimulai Agustus dan semester genap dimulai Februari (WIB).</p></section></>}
 {user?.role === 'admin' && <ProfileSecurity user={user}/>}
 </div>;
}
