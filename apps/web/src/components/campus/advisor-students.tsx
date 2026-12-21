
import { useState } from 'react';
import { useSearchParams } from 'react-router';
import {
  Users, Clock, AlertTriangle, CheckCircle2,
  ChevronRight, ArrowLeft, FileText, Download,
  CalendarDays, Sparkles, RefreshCw
} from 'lucide-react';
import type { RecordModel } from 'pocketbase';
import { TimeAgo } from '@/components/campus/time-ago';
import { pocketbaseClient as pb } from '@/lib/pocketbase-client';
import { usePocketbaseRecords } from '@/hooks/use-pocketbase-records';
import {
  academicSettings,
  calculateAcademic,
  semesterLabel
} from '@/lib/academic-calculation';

type Props = {
  user: RecordModel | null;
  students: RecordModel[];
  requirements: RecordModel[];
  evidence: RecordModel[];
  loading: boolean;
  reload: () => void;
};

export function AdvisorStudents({
  user, students, requirements, evidence, loading, reload
}: Props) {
  const [params, setParams] = useSearchParams();
  const [message, setMessage] = useState('');

  const settings = usePocketbaseRecords('settings', {
    enabled: !!user,
    sort: 'created,id'
  });

  // Hanya mahasiswa yang ditetapkan kepada dosen login.
  const assigned = students.filter(
    s => s.role === 'mahasiswa' && s.pa === user?.id
  );

  const selectedId = params.get('student');
  const selected = assigned.find(s => s.id === selectedId);
  // Gunakan akun mahasiswa yang dipilih sebagai sumber foto dan ikuti perubahannya.
  const selectedProfile = usePocketbaseRecords('users', {
    enabled: !!selected,
    filter: pb.filter('id = {:id}', { id: selected?.id || '' }),
    realtime: true
  });
  const profile = selectedProfile.records.find(record => record.id === selected?.id) || selected;
  const avatarUrl = profile?.avatar ? pb.files.getURL(profile, profile.avatar) : '';

  const getStudentEvidence = (studentId: string) =>
    evidence
      .filter(e => e.owner === studentId)
      .sort((a, b) =>
        String(b.updated || b.created || '').localeCompare(
          String(a.updated || a.created || '')
        )
      );

  const latestEvidence = (studentId: string, requirementId: string) =>
    getStudentEvidence(studentId).find(
      e => e.requirement === requirementId
    );

  const getProgress = (studentId: string) => {
    const completed = requirements.filter(
      r => latestEvidence(studentId, r.id)?.status === 'Disetujui'
    ).length;

    return {
      completed,
      total: requirements.length,
      percent: requirements.length
        ? Math.round(completed / requirements.length * 100)
        : 0
    };
  };

  const pending = evidence.filter(
    e =>
      assigned.some(s => s.id === e.owner) &&
      e.status === 'Menunggu Verifikasi' &&
      !!e.file
  );

  const average = assigned.length
    ? Math.round(
      assigned.reduce(
        (sum, s) => sum + getProgress(s.id).percent, 0
      ) / assigned.length
    )
    : 0;

  const attention = assigned.filter(s => {
    const progress = getProgress(s.id);
    const rejected = getStudentEvidence(s.id).some(
      e => e.status === 'Ditolak'
    );
    return progress.percent < 50 || rejected;
  });

  const openStudent = (id: string) => {
    const next = new URLSearchParams(params);
    next.set('student', id);
    setParams(next);
  };

  const backToList = () => {
    const next = new URLSearchParams(params);
    next.delete('student');
    setParams(next);
  };

  async function downloadFile(record: RecordModel) {
    try {
      const token = await pb.files.getToken();
      const url = pb.files.getURL(record, record.file, { token });
      window.open(url, '_blank', 'noopener,noreferrer');
    } catch (error) {
      console.error('Unduh bukti gagal:', error);
      setMessage('File bukti tidak dapat diunduh.');
    }
  }

  const academicRecord = settings.records[0];
  const academic = selected && academicRecord
    ? calculateAcademic(
      selected.angkatan,
      academicSettings(academicRecord),
      Date.now()
    )
    : null;

  const studentEvidence = selected
    ? getStudentEvidence(selected.id)
    : [];

  if (selected) {
    const progress = getProgress(selected.id);

    return (
      <div className="advisor-students">
        <button className="advisor-back" onClick={backToList}>
          <ArrowLeft size={16} />
          Kembali ke Mahasiswa Bimbingan
        </button>

        <section className="advisor-student-profile">
          <div className="advisor-avatar">
            {avatarUrl && (
              <img
                key={avatarUrl}
                src={avatarUrl}
                alt=""
                onError={event => { event.currentTarget.style.display = 'none'; }}
              />
            )}
            <span>{(selected.name || 'M').slice(0, 2).toUpperCase()}</span>
          </div>

          <div className="advisor-profile-info">
            <h1>{selected.name}</h1>
            <p>
              NIM {selected.nim || '—'} ·
              {selected.program_studi || ' Program studi belum diisi'} ·
              Angkatan {selected.angkatan || '—'}
            </p>
            <small>{selected.email}</small>
          </div>

          <div className="advisor-profile-progress">
            <strong>{progress.percent}%</strong>
            <span>{progress.completed}/{progress.total} selesai</span>
          </div>
        </section>

        {studentEvidence.some(e => e.status === 'Ditolak') && (
          <div className="advisor-alert">
            <AlertTriangle size={16} />
            Mahasiswa memiliki bukti yang perlu diperbaiki.
          </div>
        )}

        {message && (
          <div className="advisor-message" role="status">
            {message}
          </div>
        )}

        <div className="advisor-detail-grid">
          <section className="advisor-card">
            <h2>Persyaratan & Verifikasi Bukti</h2>

            {requirements.map(r => {
              const item = latestEvidence(selected.id, r.id);

              return (
                <article className="advisor-evidence" key={r.id}>
                  <div className="advisor-evidence-head">
                    <div>
                      <strong>{r.title}</strong>
                      <small>
                        {r.category || 'Persyaratan'} ·
                        {item ? ' Bukti sudah diunggah' : ' Belum selesai'}
                      </small>
                    </div>

                    <span className={
                      item?.status === 'Disetujui'
                        ? 'advisor-status approved'
                        : item?.status === 'Ditolak'
                          ? 'advisor-status rejected'
                          : item?.status === 'Menunggu Verifikasi'
                            ? 'advisor-status waiting'
                            : 'advisor-status'
                    }>
                      {item?.status || 'Belum ada bukti'}
                    </span>
                  </div>

                  {item?.file && (
                    <button
                      className="advisor-file"
                      onClick={() => void downloadFile(item)}
                    >
                      <FileText size={14} />
                      {item.file}
                      <Download size={14} />
                    </button>
                  )}

                  {item?.student_note && (
                    <p className="advisor-student-note">
                      Catatan mahasiswa: {item.student_note}
                    </p>
                  )}

                  {!item && (
                    <small className="advisor-no-file">
                      Mahasiswa belum mengunggah bukti.
                    </small>
                  )}
                </article>
              );
            })}
          </section>

          <aside className="advisor-detail-side">
            <section className="advisor-card">
              <h2><Sparkles size={17} /> Ringkasan Bimbingan</h2>
              <p>
                {progress.percent < 50
                  ? 'Progres mahasiswa masih perlu diperhatikan. Prioritaskan konsultasi dan penyelesaian persyaratan yang belum terpenuhi.'
                  : 'Progres mahasiswa berjalan cukup baik. Lanjutkan pemantauan dan verifikasi bukti yang masuk.'}
              </p>
              <p>
                {studentEvidence.filter(
                  e => e.status === 'Menunggu Verifikasi'
                ).length} bukti menunggu verifikasi.
              </p>
              <p>
                {studentEvidence.filter(
                  e => e.status === 'Ditolak'
                ).length} bukti ditolak dan perlu diperbaiki.
              </p>
            </section>

            <section className="advisor-card">
              <h2><CalendarDays size={17} /> Jadwal Akademik</h2>
              <div className="advisor-schedule-row">
                <span>Semester</span>
                <strong>
                  {settings.isLoading
                    ? 'Memuat...'
                    : academic
                      ? semesterLabel(
                        academic.semester,
                        academic.totalSemesters
                      )
                      : 'Belum tersedia'}
                </strong>
              </div>

              <div className="advisor-schedule-row">
                <span>Batas sebelum sidang</span>
                <strong>{academic?.deadline || '—'}</strong>
              </div>

              <div className="advisor-schedule-row">
                <span>Perkiraan lulus</span>
                <strong>{academic?.graduation || '—'}</strong>
              </div>
            </section>
          </aside>
        </div>
      </div>
    );
  }

  return (
    <div className="advisor-students">
      <div className="advisor-heading">
        <h1>Mahasiswa Bimbingan</h1>
        <p>
          Pantau progres persyaratan kelulusan, verifikasi bukti,
          dan prioritaskan mahasiswa yang perlu perhatian.
        </p>
      </div>

      {message && (
        <div className="advisor-message" role="status">{message}</div>
      )}

      <div className="advisor-stats">
        <div className="advisor-stat">
          <span>Mahasiswa bimbingan</span>
          <strong>{assigned.length}</strong>
        </div>

        <div className="advisor-stat">
          <span>Rata-rata progres</span>
          <strong>{average}%</strong>
        </div>

        <div className="advisor-stat">
          <span>Bukti menunggu verifikasi</span>
          <strong className="orange">{pending.length}</strong>
        </div>

        <div className="advisor-stat">
          <span>Perlu perhatian</span>
          <strong className="red">{attention.length}</strong>
        </div>
      </div>

      <div className="advisor-main-grid">
        <section className="advisor-card">
          <div className="advisor-card-title">
            <h2>Daftar mahasiswa</h2>
            <small>Berikut antrean terbanyak di atas</small>
          </div>

          {loading ? (
            <p>Memuat mahasiswa bimbingan...</p>
          ) : assigned.length ? (
            <div className="advisor-student-list">
                {[...assigned].sort((a, b) =>
                  getStudentEvidence(b.id).filter(
                    e => e.status === 'Menunggu Verifikasi'
                  ).length -
                  getStudentEvidence(a.id).filter(
                    e => e.status === 'Menunggu Verifikasi'
                  ).length
                ).map(s => {
                const progress = getProgress(s.id);
                const waiting = getStudentEvidence(s.id).filter(
                  e => e.status === 'Menunggu Verifikasi'
                ).length;
                const rejected = getStudentEvidence(s.id).some(
                  e => e.status === 'Ditolak'
                );

                return (
                  <button
                    className="advisor-student-row"
                    key={s.id}
                    onClick={() => openStudent(s.id)}
                  >
                    <span className="advisor-student-name">
                      <strong>{s.name}</strong>
                      <small>
                        {s.nim || s.email} · Angkatan {s.angkatan || '—'}
                      </small>
                    </span>

                    <span className="advisor-progress">
                      <strong>{progress.percent}%</strong>
                      <i>
                        <span style={{ width: `${progress.percent}%` }} />
                      </i>
                    </span>

                    <span className="advisor-count">
                      {progress.completed}/{progress.total} disetujui
                    </span>

                    <span className={
                      rejected || progress.percent < 50
                        ? 'advisor-status rejected'
                        : waiting
                          ? 'advisor-status waiting'
                          : 'advisor-status approved'
                    }>
                      {rejected || progress.percent < 50
                        ? 'Perhatian'
                        : waiting
                          ? `${waiting} menunggu`
                          : 'Aman'}
                    </span>

                    <ChevronRight size={17} />
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="advisor-empty">
              <Users size={28} />
              <strong>Belum ada mahasiswa bimbingan</strong>
              <p>
                Mahasiswa yang ditetapkan oleh Admin
                akan muncul di halaman ini.
              </p>
            </div>
          )}
        </section>

        <aside className="advisor-side">
          <section className="advisor-card">
            <div className="advisor-card-title">
              <h2>Antrean verifikasi</h2>
              <small>{pending.length} bukti</small>
            </div>

            {pending.slice(0, 5).map(e => {
              const student = assigned.find(s => s.id === e.owner);
              const req = requirements.find(r => r.id === e.requirement);

              return (
                <button
                  className="advisor-queue-row"
                  key={e.id}
                  onClick={() => student && openStudent(student.id)}
                >
                  <strong>{req?.title || 'Persyaratan'}</strong>
                  <small>
                    {student?.name || 'Mahasiswa'} · <TimeAgo value={e.updated || e.created} />
                  </small>
                  <span>Menunggu verifikasi</span>
                </button>
              );
            })}

            {!pending.length && (
              <p className="advisor-empty-small">
                Tidak ada bukti yang menunggu verifikasi.
              </p>
            )}
          </section>

          <section className="advisor-card advisor-summary">
            <h2><Sparkles size={17} /> Ringkasan Seluruh Bimbingan</h2>
            <h3>Gambaran umum</h3>
            <p>
              Rata-rata progres mahasiswa bimbingan saat ini {average}%.
              Terdapat {attention.length} mahasiswa yang perlu perhatian.
            </p>

            <h3>Prioritas minggu ini</h3>
            <p>
              {pending.length
                ? `Periksa ${pending.length} bukti yang masih menunggu verifikasi.`
                : 'Belum ada antrean verifikasi yang perlu ditindaklanjuti.'}
            </p>

            <button
              className="advisor-refresh"
              onClick={() => {
                setMessage('');
                reload();
              }}
            >
              <RefreshCw size={14} /> Perbarui ringkasan
            </button>
          </section>
        </aside>
      </div>
    </div>
  );
}
