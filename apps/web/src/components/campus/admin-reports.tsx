import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { Printer } from 'lucide-react';
import type { RecordModel } from 'pocketbase';
import { usePocketbaseRecords } from '@/hooks/use-pocketbase-records';
import { studentProgress } from '@/lib/admin-progress';
import { academicSettings, calculateAcademic } from '@/lib/academic-calculation';
import '@/components/campus/admin-reports.css';

const DAY = 24 * 60 * 60 * 1000;
const groups = [
 { label: '0%', test: (value: number) => value === 0 },
 { label: '1–25%', test: (value: number) => value > 0 && value <= 25 },
 { label: '26–50%', test: (value: number) => value > 25 && value <= 50 },
 { label: '51–75%', test: (value: number) => value > 50 && value <= 75 },
 { label: '76–99%', test: (value: number) => value > 75 && value < 100 },
 { label: '100%', test: (value: number) => value === 100 },
];

function recordTime(value: unknown) {
 if (!value) return NaN;
 const text = String(value);
 const normalized = text.replace(' ', 'T');
 return Date.parse(/[zZ]$|[+-]\d{2}:\d{2}$/.test(normalized) ? normalized : `${normalized}Z`);
}
function mean(values: number[]) { return values.length ? Math.round(values.reduce((a, b) => a + b, 0) / values.length) : 0; }
function dateLabel(now: number) { return new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Jakarta' }).format(now); }
function monthKey(time: number) {
 const date = new Date(time + 7 * 60 * 60 * 1000);
 return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
}

export function AdminReports({ students, requirements, evidence, loading, error }: { students: RecordModel[]; requirements: RecordModel[]; evidence: RecordModel[]; loading: boolean; error: boolean }) {
 const settings = usePocketbaseRecords('settings', { sort: 'created,id', realtime: true });
 const posts = usePocketbaseRecords('posts', { realtime: true });
 const replies = usePocketbaseRecords('replies', { realtime: true });
 const participations = usePocketbaseRecords('event_participations', { realtime: true });
 const [cohort, setCohort] = useState('all');
 const [now, setNow] = useState<number | null>(null);
 useEffect(() => {
  setNow(Date.now());
  const timer = window.setInterval(() => setNow(Date.now()), 60000);
  return () => window.clearInterval(timer);
 }, []);

 const allStudents = students.filter(student => student.role === 'mahasiswa');
 const lecturers = students.filter(student => student.role === 'dosen');
 const cohorts = Array.from(new Set(allStudents.map(student => String(student.angkatan || '').trim()).filter(Boolean))).sort((a, b) => b.localeCompare(a));
 const hasUnassigned = allStudents.some(student => !String(student.angkatan || '').trim());
 const selected = allStudents.filter(student => cohort === 'all' || (cohort === 'unassigned' ? !String(student.angkatan || '').trim() : String(student.angkatan || '').trim() === cohort));
 const progress = selected.map(student => ({ student, ...studentProgress(student.id, requirements, evidence) }));
 const average = mean(progress.map(item => item.percent));
 const ready = requirements.length ? progress.filter(item => item.done === requirements.length).length : 0;
 const config = settings.records[0];
 const attentionAvailable = Boolean(config && now !== null && !settings.error);
 const attention = config && now !== null && !settings.error ? progress.flatMap(item => {
  if (!requirements.length || item.done === requirements.length) return [];
  const academic = calculateAcademic(item.student.angkatan, academicSettings(config), now);
  if (!academic) return [];
  const days = Math.ceil((academic.deadlineTime - now) / DAY);
  const unfinished = requirements.filter(requirement => item.latest.get(requirement.id)?.status !== 'Disetujui');
  const unfinishedNames = unfinished.map(requirement => String(requirement.title || 'Tanpa judul'));
  const base = { ...item, days, deadline: academic.deadline, unfinishedCount: unfinished.length, unfinishedNames };
  if (academic.deadlineTime < now) return [{ ...base, severity: 'Tinggi', reason: `Batas waktu sidang (${academic.deadline}) telah terlewati dengan ${unfinished.length} persyaratan belum selesai.`, recommendation: 'Segera hubungi mahasiswa dan jadwalkan konsultasi dengan Dosen Pembimbing Akademik.' }];
  if (days <= 180 && item.percent < 75) return [{ ...base, severity: 'Sedang', reason: `Sisa waktu menuju sidang ${days} hari, progres baru ${item.percent}% (di bawah 75%).`, recommendation: 'Ingatkan mahasiswa untuk melengkapi persyaratan dan lakukan pemantauan progres secara berkala.' }];
  return [];
 }).sort((a, b) => a.days - b.days) : [];
 const missingCohort = progress.filter(item => !config || !calculateAcademic(item.student.angkatan, academicSettings(config), now)).length;
 const distribution = groups.map(group => ({ ...group, count: progress.filter(item => group.test(item.percent)).length }));
 const maxDistribution = Math.max(1, ...distribution.map(group => group.count));
 const groupNames = Array.from(new Set(selected.map(student => String(student.angkatan || '').trim() || 'Tidak ada angkatan'))).sort((a, b) => b.localeCompare(a));
 const perCohort = groupNames.map(name => {
  const members = progress.filter(item => (String(item.student.angkatan || '').trim() || 'Tidak ada angkatan') === name);
  return { name, count: members.length, average: mean(members.map(item => item.percent)) };
 });
 const perRequirement = requirements.map(requirement => {
  const done = progress.filter(item => item.latest.get(requirement.id)?.status === 'Disetujui').length;
  return { requirement, done, percent: selected.length ? Math.round(done / selected.length * 100) : 0 };
 }).sort((a, b) => a.percent - b.percent || String(a.requirement.title).localeCompare(String(b.requirement.title)));
 const selectedIds = new Set(selected.map(student => student.id));
 const inCohort = (record: RecordModel) => cohort === 'all' || selectedIds.has(record.owner);
 const recent = (record: RecordModel) => { const time = recordTime(record.created); return now !== null && Number.isFinite(time) && time >= now - 30 * DAY && time <= now; };
 const recentPosts = posts.records.filter(record => inCohort(record) && recent(record)).length;
 const recentReplies = replies.records.filter(record => inCohort(record) && recent(record)).length;
 const today = now === null ? '' : new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
 const clock = now === null ? '' : new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(now);
 const upcomingEvents = posts.records.filter(record => {
  if (record.kind !== 'event' || !record.event_date || !today) return false;
  const date = String(record.event_date).slice(0, 10);
  if (date !== today) return date > today;
  const times = String(record.event_time || '').match(/\b(?:[01]?\d|2[0-3])[.:][0-5]\d\b/g);
  if (!times?.length) return true;
  const parts = times[times.length - 1].split(/[.:]/);
  return `${parts[0].padStart(2, '0')}:${parts[1]}` >= clock;
 }).length;
 const totalParticipations = participations.records.filter(inCohort).length;
 const months = now === null ? [] : Array.from({ length: 6 }, (_, i) => {
  const jakarta = new Date(now + 7 * 60 * 60 * 1000);
  const date = new Date(Date.UTC(jakarta.getUTCFullYear(), jakarta.getUTCMonth() - 5 + i, 1));
  const key = monthKey(date.getTime());
  return { key, label: new Intl.DateTimeFormat('id-ID', { month: 'short', timeZone: 'UTC' }).format(date), count: selected.filter(student => { const time = recordTime(student.created); return Number.isFinite(time) && monthKey(time) === key; }).length };
 });
 const maxMonth = Math.max(1, ...months.map(month => month.count));
 const cohortLabel = cohort === 'all' ? 'Semua angkatan' : cohort === 'unassigned' ? 'Tanpa angkatan' : `Angkatan ${cohort}`;

 if (loading) return <div className="admin-page"><h1>Laporan Progres</h1><p role="status">Memuat laporan…</p></div>;
 if (error) return <div className="admin-page"><h1>Laporan Progres</h1><p className="error" role="alert">Laporan tidak dapat dimuat. Coba muat ulang halaman.</p></div>;
 return <div className="admin-page report-page">
  <div className="report-heading"><div><h1>Laporan Progres</h1><p>Per {now === null ? '…' : dateLabel(now)} · {cohortLabel}</p></div><div className="report-actions"><label className="report-select"><span className="report-visually-hidden">Filter angkatan</span><select value={cohort} onChange={event => setCohort(event.target.value)}><option value="all">Semua angkatan</option>{cohorts.map(value => <option value={value} key={value}>Angkatan {value}</option>)}{hasUnassigned && <option value="unassigned">Tanpa angkatan</option>}</select></label><button className="button admin-outline" onClick={() => window.print()}><Printer size={16}/> Cetak / PDF</button></div></div>
  <div className="report-stats">
   <div className="report-stat"><small>Mahasiswa</small><strong>{selected.length}</strong><span>{requirements.length} persyaratan aktif</span></div>
   <div className="report-stat"><small>Rata-rata progres</small><strong className="report-blue">{average}%</strong><span>dari seluruh persyaratan</span></div>
   <div className="report-stat"><small>Siap sidang</small><strong className="report-green">{ready}</strong><span>semua persyaratan selesai</span></div>
   <div className="report-stat"><small>Perlu perhatian</small><strong className="report-red">{attentionAvailable ? attention.length : '—'}</strong><span>mendekati / lewat batas</span></div>
  </div>
  <div className="report-two-columns">
   <section className="report-card"><h2>Distribusi Progres</h2><p>Jumlah mahasiswa berdasarkan persentase persyaratan yang sudah selesai.</p><div className="report-bars" aria-label="Distribusi progres mahasiswa">{distribution.map((group, i) => <div className="report-bar-column" key={group.label}><div className="report-bar-space"><span className="report-bar-value">{group.count}</span><div className={`report-bar ${i === 5 ? 'complete' : ''}`} style={{ height: `${group.count ? Math.max(4, group.count / maxDistribution * 135) : 3}px` }}/></div><small>{group.label}</small></div>)}</div></section>
   <section className="report-card"><h2>Rata-rata Progres per Angkatan</h2><p>Membandingkan kemajuan antar angkatan.</p><div className="report-cohorts">{perCohort.length ? perCohort.map(group => <div className="report-cohort" key={group.name}><div><strong>{group.name === 'Tidak ada angkatan' ? group.name : `Angkatan ${group.name}`}</strong><small>{group.count} mahasiswa</small></div><div className="report-track"><span style={{ width: `${group.average}%` }}/></div><b>{group.average}%</b></div>) : <p className="report-empty">Belum ada data mahasiswa.</p>}</div></section>
  </div>
  <section className="report-card report-requirements"><h2>Penyelesaian per Persyaratan</h2><p>Diurutkan dari yang paling jarang diselesaikan. Persyaratan di bagian atas mungkin perlu sosialisasi atau pendampingan tambahan.</p>{perRequirement.length ? perRequirement.map(({ requirement, done, percent }) => <div className="report-requirement" key={requirement.id}><div><strong>{requirement.title}</strong><small>{requirement.category || 'Tanpa kategori'}</small></div><div className="report-track"><span style={{ width: `${percent}%` }}/></div><div className="report-requirement-value"><b>{percent}%</b> · {done}/{selected.length}</div></div>) : <p className="report-empty">Belum ada persyaratan roadmap.</p>}</section>
  <section className="report-card report-attention"><h2>Mahasiswa Perlu Perhatian</h2><p><span className="report-pill high">Tinggi</span> batas sebelum sidang sudah lewat · <span className="report-pill medium">Sedang</span> sisa ≤ 180 hari dan progres di bawah 75%</p>{settings.isLoading || now === null ? <p className="report-empty">Memuat pengaturan akademik…</p> : !attentionAvailable ? <p className="report-empty" role="alert">Pengaturan akademik tidak tersedia. Data perhatian belum dapat dihitung.</p> : attention.length ? <div className="report-attention-list">{attention.map(item => <div className="report-attention-row" key={item.student.id}><div className="report-attention-head"><div><Link to={`/?tab=students&student=${encodeURIComponent(item.student.id)}`}><strong>{item.student.name || 'Mahasiswa'}</strong></Link><small>{item.student.nim || 'NIM belum tersedia'} · Angkatan {item.student.angkatan || '-'}</small></div><span className={`report-pill ${item.severity === 'Tinggi' ? 'high' : 'medium'}`}>{item.severity}</span></div><div className="report-attention-meta"><span><b>Progres</b> {item.percent}%</span><span><b>Sisa waktu</b> {item.days < 0 ? `Lewat ${Math.abs(item.days)} hari` : `${item.days} hari`}</span><span><b>Batas sidang</b> {item.deadline}</span><span><b>Belum selesai</b> {item.unfinishedCount} persyaratan</span></div><div className="report-attention-unfinished">{item.unfinishedNames.join(', ')}</div><p className="report-attention-reason"><b>Alasan:</b> {item.reason}</p><p className="report-attention-recommendation"><b>Rekomendasi:</b> {item.recommendation}</p></div>)}</div> : <p className="report-empty">Tidak ada mahasiswa yang perlu perhatian khusus saat ini.</p>}{attentionAvailable && missingCohort > 0 && <p className="report-note">{missingCohort} mahasiswa belum memiliki angkatan yang valid, sehingga batas waktunya belum dapat dihitung.</p>}</section>
  <div className="report-two-columns">
   <section className="report-card"><h2>Aktivitas Community</h2><p>30 hari terakhir ({cohortLabel.toLowerCase()}). Event mendatang ditampilkan untuk seluruh community.</p>{posts.error || replies.error || participations.error ? <p className="error" role="alert">Aktivitas community tidak dapat dimuat.</p> : <div className="report-activity"><div><strong>{posts.isLoading || now === null ? '—' : recentPosts}</strong><small>Postingan baru</small></div><div><strong>{replies.isLoading || now === null ? '—' : recentReplies}</strong><small>Komentar baru</small></div><div><strong>{participations.isLoading ? '—' : totalParticipations}</strong><small>Pendaftaran event</small></div><div><strong>{posts.isLoading || now === null ? '—' : upcomingEvents}</strong><small>Event mendatang · semua angkatan</small></div></div>}</section>
   <section className="report-card"><h2>Pendaftar Baru</h2><p>Jumlah akun mahasiswa yang dibuat dalam 6 bulan terakhir.</p>{now === null ? <p className="report-empty">Memuat grafik…</p> : <div className="report-bars report-month-bars" aria-label="Pendaftar mahasiswa baru per bulan">{months.map(month => <div className="report-bar-column" key={month.key}><div className="report-bar-space"><span className="report-bar-value">{month.count}</span><div className="report-bar" style={{ height: `${month.count ? Math.max(4, month.count / maxMonth * 110) : 3}px` }}/></div><small>{month.label} {month.key.slice(0, 4)}</small></div>)}</div>}</section>
  </div>
  <section className="report-card report-advisors"><h2>Dosen PA</h2><p>{lecturers.length} akun dosen · Jumlah dan rata-rata progres bimbingan mengikuti filter angkatan.</p>{lecturers.length ? <div className="report-advisor-list">{lecturers.map(lecturer => { const advisees = progress.filter(item => item.student.pa === lecturer.id); return <div className="report-advisor" key={lecturer.id}><strong>{lecturer.name || 'Dosen'}</strong><span>{advisees.length} mahasiswa bimbingan</span><b>{advisees.length ? `${mean(advisees.map(item => item.percent))}%` : '—'}</b></div>; })}</div> : <p className="report-empty">Belum ada akun dosen.</p>}<p className="report-note">Mahasiswa tanpa Dosen PA tidak termasuk dalam daftar bimbingan.</p></section>
 </div>;
}
