import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { GraduationCap, Target, Lightbulb, MessageCircle, CalendarDays, Clock3, Bot, Map, Users, MapPin, CheckCircle2, XCircle, Upload, Activity, TrendingUp, ClipboardCheck, FileCheck2 } from 'lucide-react';
import { formatDate } from '@/lib/intl-format';
import type { RecordModel } from 'pocketbase';
import { usePocketbaseRecords } from '@/hooks/use-pocketbase-records';
import { AuthorAvatar } from '@/components/campus/author-avatar';
import { academicSettings, calculateAcademic } from '@/lib/academic-calculation';
/** Nama untuk sapaan: gelar depan tetap dipakai, lalu nama pertama. "Dr. Siti Rahmawati, M.Kom." → "Dr. Siti". */
function greetName(name: unknown): string {
  const words = String(name || '').replace(/,.*$/, '').trim().split(/\s+/).filter(Boolean);
  const isTitle = (w: string) => /^(dr|drs|dra|prof|ir|h|hj|ust|ustadz|ustadzah)\.?$/i.test(w);
  const titles: string[] = [];
  while (words.length > 1 && isTitle(words[0])) titles.push(words.shift() as string);
  return words.length ? [...titles, words[0]].join(' ') : '';
}

export function Dashboard({ requirements, evidence, user, students }: { requirements: RecordModel[]; evidence: RecordModel[]; user: RecordModel | null; students: RecordModel[] }) {
 const posts = usePocketbaseRecords('posts', { enabled: !!user, sort: '-created', realtime: true });
 const [days, setDays] = useState<number | null>(null);
 const [tip, setTip] = useState(0);
 const [today, setToday] = useState('');
 const [clock, setClock] = useState('');
 const staff = user?.role !== 'mahasiswa';
 const ownEvidence = staff ? evidence : evidence.filter(e => e.owner === user?.id);
 const done = new Set(ownEvidence.filter(e => e.status === 'Disetujui').map(e => e.requirement));
 const pending = requirements.filter(r => !done.has(r.id));
  const progress = requirements.length ? Math.round(done.size / requirements.length * 100) : 0;
  // Kartu Home: hitung mundur menuju batas sebelum sidang (Pengaturan Akademik).
 const settings = usePocketbaseRecords('settings', { enabled: !!user && !staff, realtime: true, sort: 'created,id' });
 const [nowMs, setNowMs] = useState<number | null>(null);
 useEffect(() => { setNowMs(Date.now()); const t = window.setInterval(() => setNowMs(Date.now()), 60000); return () => window.clearInterval(t); }, []);
 const academic = settings.records[0] ? calculateAcademic(user?.angkatan, academicSettings(settings.records[0]), nowMs) : null;
 const sidangDays = academic && nowMs !== null ? Math.max(0, Math.ceil((academic.deadlineTime - nowMs) / 86400000)) : null;
 const deadline = requirements.find(r => r.deadline)?.deadline as string | undefined;
 useEffect(() => {
  if (!deadline) return;
  const months: Record<string, number> = { januari: 0, februari: 1, maret: 2, april: 3, mei: 4, juni: 5, juli: 6, agustus: 7, september: 8, oktober: 9, november: 10, desember: 11 };
  const match = deadline.toLowerCase().match(/(\d{1,2})\s+(\w+)\s+(\d{4})/);
  if (match && months[match[2]] !== undefined) setDays(Math.max(0, Math.ceil((new Date(Number(match[3]), months[match[2]], Number(match[1])).getTime() - Date.now()) / 86400000)));
 }, [deadline]);
 const categories = [...new Set(requirements.map(r => String(r.category || 'Lainnya')))];
  const suggestions = [pending[0] ? `Mulai cicil ${pending[0].title} minggu ini. Kerjakan sedikit demi sedikit agar perjalanan kelulusan terasa lebih ringan.` : 'Semua persyaratan sudah diselesaikan. Pertahankan progresmu!', 'Periksa catatan dan status bukti di roadmap, lalu konsultasikan langkah berikutnya dengan Dosen PA.'];
  const upcomingEvents = today
    ? posts.records
      .filter(post => {
        if (post.kind !== 'event' || !post.event_date) return false;

        const eventDate = String(post.event_date).slice(0, 10);

        if (eventDate !== today) {
          return eventDate > today;
        }

        const times = String(post.event_time || '').match(
          /\b(?:[01]?\d|2[0-3])[.:][0-5]\d\b/g
        );

        if (!times?.length) return true;

        const parts = times[times.length - 1].split(/[.:]/);

        const eventTime =
          `${parts[0].padStart(2, '0')}:${parts[1]}`;

        return eventTime >= clock;
      })
      .sort((a, b) =>
        String(a.event_date).localeCompare(String(b.event_date)) ||
        String(a.event_time).localeCompare(String(b.event_time))
      )
      .slice(0, 4)
    : [];
  
// Mengambil 3 diskusi terbaru dari Community.
const recentDiscussions = posts.records
  .filter(post => post.kind === 'diskusi')
  .slice(0, 3);

 useEffect(() => {
    const updateDateTime = () => {
      const now = new Date();

      setToday(
        new Intl.DateTimeFormat('en-CA', {
          timeZone: 'Asia/Jakarta',
          year: 'numeric',
          month: '2-digit',
          day: '2-digit'
        }).format(now)
      );

      setClock(
        new Intl.DateTimeFormat('en-GB', {
          timeZone: 'Asia/Jakarta',
          hour: '2-digit',
          minute: '2-digit',
          hourCycle: 'h23'
        }).format(now)
      );
    };

    updateDateTime();

    const timer = window.setInterval(updateDateTime, 60000);

    return () => window.clearInterval(timer);
 }, []);

  if (user?.role === 'dosen') {
    return (
      <AdvisorAnalyticsDashboard
        user={user}
        students={students}
        requirements={requirements}
        evidence={evidence}
      />
    );
  }
 return <div className="reference-dashboard">
  <div className="dash-hero-row"><section className="dash-welcome"><h1>{staff ? `Selamat datang, ${greetName(user?.name) || 'Bapak/Ibu'}!` : `Selamat datang, ${greetName(user?.name) || 'Mahasiswa'}!`} <span>👋</span></h1><p>{staff ? 'Pantau perkembangan akademik dan bantu mahasiswa mencapai kelulusan.' : 'Yuk mulai cicil persyaratan kelulusanmu dari sekarang, sedikit demi sedikit.'}</p><div className="dash-pills">{user?.angkatan && <span>Angkatan {user.angkatan}</span>}<span>{staff ? (user?.role === 'admin' ? 'Admin' : 'Dosen PA') : 'Mahasiswa'}</span></div><div className="dash-hero-links"><Link to={staff ? '/?tab=students' : '/?tab=roadmap'}><Map size={15}/>{staff ? 'Lihat mahasiswa' : 'Lanjutkan Roadmap'}</Link>{user?.role !== 'admin' && <Link to="/?tab=advisor"><MessageCircle size={15}/>Tanya AI Advisor</Link>}<Link to="/?tab=community"><Users size={15}/>Community</Link></div></section><section className="dash-countdown">{staff ? <><small>Mahasiswa yang dapat diakses</small><strong>{students.filter(s => s.role === 'mahasiswa').length}</strong><span>mahasiswa</span><p>Pantau perkembangan melalui halaman mahasiswa.</p></> : <><small>Menuju batas sebelum sidang</small><strong>{sidangDays === null ? '—' : sidangDays}</strong><span>{academic ? `${sidangDays === 0 && nowMs !== null && academic.deadlineTime < nowMs ? 'Tenggat terlewat' : 'hari lagi'} · ${academic.deadline}` : 'Tanggal belum tersedia'}</span><p>{academic ? <>Perkiraan lulus: <b>{academic.graduation}</b> · </> : null}{pending.length ? `${pending.length} persyaratan lagi` : 'semua persyaratan selesai'}</p></>}</section></div>
  {!staff && !user?.angkatan && <div className="dash-notice"><span>✦ Lengkapi <b>profilmu</b> agar perjalanan akademikmu lebih personal.</span><Link to="/?tab=profile">Lengkapi profil</Link></div>}
  <div className="dash-grid"><section className="dash-card"><div className="dash-card-head"><h2><GraduationCap/> {staff ? 'Ringkasan bimbingan' : 'Progres Kelulusan'}</h2><Link to={staff ? '/?tab=students' : '/?tab=roadmap'}>Detail →</Link></div>{staff ? <div className="dash-staff-summary"><strong>{ownEvidence.filter(e=>e.status==='Menunggu Verifikasi').length}</strong><p>bukti menunggu verifikasi</p><Link to={user?.role === 'admin' ? '/?tab=students' : '/?tab=roadmap'}>{user?.role === 'admin' ? 'Lihat mahasiswa' : 'Lihat bukti'} →</Link></div> : <><div className="dash-progress"><div className="progress-ring" style={{background:`conic-gradient(#2179ed ${progress}%, #e4eaf2 0)`}}><span>{progress}%</span></div><p><b>{done.size}</b> dari <b>{requirements.length}</b> persyaratan kelulusan sudah kamu selesaikan.</p></div><div className="dash-categories">{categories.slice(0,3).map(c=>{const items=requirements.filter(r=>String(r.category || 'Lainnya') === c);const complete=items.filter(r=>done.has(r.id)).length;return <div key={c}><div><span>{c}</span><b>{complete}/{items.length}</b></div><div className="dash-track"><span style={{width:`${items.length ? complete/items.length*100 : 0}%`}}/></div></div>})}</div></>}</section>
  <section className="dash-card"><div className="dash-card-head"><h2><Target/> {staff ? 'Perlu ditinjau' : 'Fokus Berikutnya'}</h2><Link to={user?.role === 'admin' ? '/?tab=students' : '/?tab=roadmap'}>Semua ({staff ? ownEvidence.filter(e=>e.status==='Menunggu Verifikasi').length : pending.length}) →</Link></div>{staff ? ownEvidence.filter(e=>e.status==='Menunggu Verifikasi').slice(0,3).map(e=><Link className="dash-focus" to="/?tab=roadmap" key={e.id}><span><Clock3/></span><div><b>{e.expand?.requirement?.title || 'Bukti akademik'}</b><small>Menunggu verifikasi</small></div></Link>) : pending.slice(0,3).map(r=><Link className="dash-focus" to="/?tab=roadmap" key={r.id}><span><Clock3/></span><div><b>{r.title}</b><small>{r.category} · belum selesai</small></div></Link>)}{(staff ? !ownEvidence.some(e=>e.status==='Menunggu Verifikasi') : !pending.length) && <p className="dash-empty">Tidak ada yang perlu ditindaklanjuti.</p>}</section>
  <section className="dash-card dash-advice"><div className="dash-card-head"><h2><Lightbulb/> {staff ? 'Pengingat untuk Anda' : 'Saran AI untuk Kamu'}</h2></div><div className="dash-advice-body"><span><Bot/></span><p>{staff ? 'Tinjau bukti mahasiswa dan berikan arahan sesuai perkembangan akademik mereka.' : suggestions[tip]}</p></div><div className="dash-card-foot">{!staff && <button onClick={()=>setTip((tip+1)%suggestions.length)}>↻ Saran lain</button>}<Link to={user?.role === 'admin' ? '/?tab=students' : '/?tab=advisor'}>{user?.role === 'admin' ? 'Lihat mahasiswa' : 'Tanya lebih lanjut'} →</Link></div></section></div>
   <div className="dash-bottom-grid">
     {!staff && (
       <section className="dash-card">
         <div className="dash-card-head">
           <h2>
             <MessageCircle />
             Diskusi Terbaru
           </h2>

           <Link to="/?tab=community">
             Lihat semua →
           </Link>
         </div>

         {posts.isLoading ? (
           <p className="dash-empty">Memuat diskusi...</p>
         ) : posts.error ? (
           <p className="dash-empty">
             Diskusi belum dapat dimuat. Periksa koneksi Anda.
           </p>
         ) : recentDiscussions.length > 0 ? (
           <div>
             {recentDiscussions.map(post => (
               <Link
                 to={`/?tab=community&post=${encodeURIComponent(post.id)}`}
                 className="dash-post"
                 key={post.id}
               >
                 <AuthorAvatar record={post} />

                 <div>
                   <b>{post.author_name || 'Pengguna'}</b>
                   <small>
                     {post.created
                       ? formatDate(post.created, {
                         locale: 'id-ID',
                         dateStyle: 'medium',
                       })
                       : '—'}
                   </small>
                   <p>{post.body || post.title || 'Postingan diskusi'}</p>
                 </div>

                 <MessageCircle size={15} />
               </Link>
             ))}
           </div>
         ) : (
           <p className="dash-empty">
             Belum ada diskusi terbaru.
           </p>
         )}
       </section>
     )}
<section className="dash-card dash-upcoming-card">
     <div className="dash-card-head">
       <h2>
         <CalendarDays />
         Event Mendatang
       </h2>

       <Link to="/?tab=community">
         Lihat semua →
       </Link>
     </div>

     {posts.isLoading ? (
       <p className="dash-empty">Memuat event...</p>
     ) : posts.error ? (
       <p className="dash-empty">
         Event belum dapat dimuat. Periksa koneksi Anda.
       </p>
     ) : upcomingEvents.length ? (
       <div className="dash-upcoming-list">
         {upcomingEvents.map(event => (
           <Link
             to={`/?tab=community&post=${encodeURIComponent(event.id)}`}
             className="dash-upcoming-event"
             key={event.id}
           >
             <span className="dash-upcoming-icon">
               <CalendarDays size={17} />
             </span>

             <span className="dash-upcoming-info">
               <b>{event.title || 'Event Community'}</b>

               <small>
                 {formatDate(
                   `${String(event.event_date).slice(0, 10)}T00:00:00Z`,
                   { locale: 'id-ID', dateStyle: 'medium' }
                 )}
                 {event.event_time ? ` · ${event.event_time}` : ''}
               </small>

               {event.event_location && (
                 <small className="dash-upcoming-location">
                   <MapPin size={12} />
                   {event.event_location}
                 </small>
               )}
             </span>
           </Link>
         ))}
       </div>
     ) : (
       <p className="dash-empty">
         Belum ada event mendatang.
         <br />
         Event yang dibuat di Community akan muncul di sini.
       </p>
     )}
   </section></div>
 </div>;
}

function AdvisorAnalyticsDashboard({
  user,
  students,
  requirements,
  evidence
}: {
  user: RecordModel | null;
  students: RecordModel[];
  requirements: RecordModel[];
  evidence: RecordModel[];
}) {
  // Hanya mengambil mahasiswa yang ditugaskan kepada dosen login.
  const assigned = students.filter(
    s => s.role === 'mahasiswa' && s.pa === user?.id
  );

  const assignedIds = new Set(assigned.map(s => s.id));

  // Hanya mengambil bukti milik mahasiswa bimbingan dosen ini.
  const ownEvidence = evidence.filter(
    e => assignedIds.has(String(e.owner))
  );

  const waiting = ownEvidence.filter(
    e => e.status === 'Menunggu Verifikasi'
  );

  const approved = ownEvidence.filter(
    e => e.status === 'Disetujui'
  );

  const rejected = ownEvidence.filter(
    e => e.status === 'Ditolak'
  );

  // Menghitung perkembangan mahasiswa berdasarkan persyaratan.
  const studentProgress = assigned.map(student => {
    const completed = requirements.filter(requirement =>
      ownEvidence.some(
        e =>
          e.owner === student.id &&
          e.requirement === requirement.id &&
          e.status === 'Disetujui'
      )
    ).length;

    const percent = requirements.length
      ? Math.round(completed / requirements.length * 100)
      : 0;

    return {
      ...student,
      completed,
      percent
    };
  });

  const completedStudents = studentProgress.filter(
    s => requirements.length > 0 && s.percent === 100
  ).length;

  const activeStudents = studentProgress.filter(
    s => s.percent > 0 && s.percent < 100
  ).length;

  const inactiveStudents = studentProgress.filter(
    s => s.percent === 0
  ).length;

  // Data aktivitas lima bulan terakhir.
  const months = Array.from({ length: 5 }, (_, index) => {
    const date = new Date();
    date.setDate(1);
    date.setMonth(date.getMonth() - (4 - index));

    return {
      key: `${date.getFullYear()}-${date.getMonth()}`,
      label: date.toLocaleDateString('id-ID', { month: 'short' }),
      year: date.getFullYear(),
      month: date.getMonth()
    };
  });

  const monthlyData = months.map(month => {
    const records = ownEvidence.filter(e => {
      const date = new Date(e.created);
      return (
        date.getFullYear() === month.year &&
        date.getMonth() === month.month
      );
    });

    return {
      ...month,
      approved: records.filter(
        e => e.status === 'Disetujui'
      ).length,
      pending: records.filter(
        e => e.status === 'Menunggu Verifikasi'
      ).length
    };
  });

  const maxValue = Math.max(
    1,
    ...monthlyData.map(d => Math.max(d.approved, d.pending))
  );

  const chartHeight = 150;
  const chartWidth = 480;

  const getPoints = (key: 'approved' | 'pending') =>
    monthlyData.map((item, index) => {
      const x = 30 + index * (chartWidth - 60) / 4;
      const y = chartHeight - 15 -
        (item[key] / maxValue) * (chartHeight - 35);

      return `${x},${y}`;
    }).join(' ');

  // Aktivitas terbaru berdasarkan waktu pembuatan bukti.
  const recentActivity = [...ownEvidence]
    .sort((a, b) =>
      String(b.created || '').localeCompare(String(a.created || ''))
    )
    .slice(0, 5);

  const formatDate = (value: string) => {
    if (!value) return 'Tanggal tidak tersedia';

    const date = new Date(value);

    return Number.isNaN(date.getTime())
      ? 'Tanggal tidak tersedia'
      : date.toLocaleString('id-ID', {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit'
      });
  };

  const getStudentName = (owner: string) =>
    assigned.find(s => s.id === owner)?.name || 'Mahasiswa';

  const getActivityTitle = (status: string) => {
    if (status === 'Disetujui') return 'Pengajuan disetujui';
    if (status === 'Ditolak') return 'Pengajuan ditolak';
    return 'Mahasiswa mengunggah bukti';
  };

  const getActivityIcon = (status: string) => {
    if (status === 'Disetujui') return <CheckCircle2 size={19} />;
    if (status === 'Ditolak') return <XCircle size={19} />;
    return <Upload size={19} />;
  };

  const averageProgress = studentProgress.length
    ? Math.round(
      studentProgress.reduce((sum, s) => sum + s.percent, 0) /
      studentProgress.length
    )
    : 0;

  return (
    <div className="advisor-analytics">

      {/* BANNER SELAMAT DATANG */}
      <section className="advisor-dash-hero">
        <div className="advisor-dash-hero-content">
          <span className="advisor-dash-role">DOSEN PEMBIMBING AKADEMIK</span>

          <h1>
            Selamat datang, {greetName(user?.name) || 'Bapak/Ibu'}!
            <span> 👋</span>
          </h1>

          <p>
            Pantau perkembangan akademik dan bimbingan mahasiswa
            secara real-time.
          </p>

          <span className="advisor-dash-badge">Dosen PA</span>

          <div className="advisor-dash-links">
            <Link to="/?tab=dashboard" className="active">
              <Activity size={16} />
              Dashboard
            </Link>

            <Link to="/?tab=students">
              <Users size={16} />
              Mahasiswa Bimbingan
            </Link>

            <Link to="/?tab=roadmap">
              <ClipboardCheck size={16} />
              Antrean Verifikasi
            </Link>
          </div>
        </div>

        <div className="advisor-dash-hero-art">
          <GraduationCap size={90} />
          <FileCheck2 size={65} />
          <CheckCircle2 size={40} />
        </div>
      </section>

      {/* KARTU STATISTIK */}
      <section className="advisor-dash-stats">

        <article className="advisor-dash-stat">
          <span className="blue">
            <Users size={23} />
          </span>
          <div>
            <small>Total Mahasiswa Bimbingan</small>
            <strong>{assigned.length}</strong>
            <p>Mahasiswa aktif dalam bimbingan</p>
          </div>
        </article>

        <article className="advisor-dash-stat">
          <span className="purple">
            <FileCheck2 size={23} />
          </span>
          <div>
            <small>Pengajuan Verifikasi</small>
            <strong>{waiting.length}</strong>
            <p>Menunggu pemeriksaan</p>
          </div>
        </article>

        <article className="advisor-dash-stat">
          <span className="green">
            <CheckCircle2 size={23} />
          </span>
          <div>
            <small>Disetujui</small>
            <strong>{approved.length}</strong>
            <p>Bukti telah disetujui</p>
          </div>
        </article>

        <article className="advisor-dash-stat">
          <span className="red">
            <XCircle size={23} />
          </span>
          <div>
            <small>Ditolak</small>
            <strong>{rejected.length}</strong>
            <p>Perlu tindak lanjut</p>
          </div>
        </article>

      </section>

      {/* AREA ANALISIS */}
      <section className="advisor-dash-analysis">

        <div className="advisor-dash-panel advisor-dash-summary">
          <div className="advisor-dash-panel-heading">
            <div>
              <h2>
                <TrendingUp size={19} />
                Ringkasan Bimbingan
              </h2>
              <p>Gambaran perkembangan mahasiswa bimbingan.</p>
            </div>
          </div>

          <div className="advisor-dash-chart-area">

            <div className="advisor-dash-donut"
              style={{
                background: `conic-gradient(
                  #287cf0 0% ${assigned.length
                    ? activeStudents / assigned.length * 100
                    : 0
                  }%,
                  #ff9f2f ${assigned.length
                    ? activeStudents / assigned.length * 100
                    : 0
                  }% ${assigned.length
                    ? (activeStudents + completedStudents) /
                    assigned.length * 100
                    : 0
                  }%,
                  #cbd5e5 ${assigned.length
                    ? (activeStudents + completedStudents) /
                    assigned.length * 100
                    : 0
                  }% 100%
                )`
              }}
            >
              <div>
                <strong>{assigned.length}</strong>
                <span>Mahasiswa</span>
              </div>
            </div>

            <div className="advisor-dash-legend">
              <div>
                <i className="blue-dot" />
                <span>
                  Aktif
                  <b>{activeStudents}</b>
                </span>
              </div>

              <div>
                <i className="orange-dot" />
                <span>
                  Selesai
                  <b>{completedStudents}</b>
                </span>
              </div>

              <div>
                <i className="gray-dot" />
                <span>
                  Belum ada progres
                  <b>{inactiveStudents}</b>
                </span>
              </div>
            </div>

          </div>

          <div className="advisor-dash-average">
            <span>Rata-rata progres bimbingan</span>
            <strong>{averageProgress}%</strong>
            <div>
              <i style={{ width: `${averageProgress}%` }} />
            </div>
          </div>
        </div>

        {/* GRAFIK PERKEMBANGAN */}
        <div className="advisor-dash-panel advisor-dash-trend">
          <div className="advisor-dash-panel-heading">
            <div>
              <h2>
                <Activity size={19} />
                Perkembangan Bimbingan
              </h2>
              <p>Aktivitas pengajuan dalam lima bulan terakhir.</p>
            </div>
          </div>

          <div className="advisor-dash-chart-legend">
            <span><i className="blue-dot" /> Disetujui</span>
            <span><i className="orange-dot" /> Menunggu</span>
          </div>

          <div className="advisor-dash-line-chart">
            <svg viewBox="0 0 480 175" role="img"
              aria-label="Grafik perkembangan pengajuan mahasiswa">
              {[0, 1, 2, 3].map(i => {
                const y = 15 + i * 45;
                return (
                  <line
                    key={i}
                    x1="30"
                    x2="450"
                    y1={y}
                    y2={y}
                    className="advisor-chart-gridline"
                  />
                );
              })}

              <polyline
                points={getPoints('approved')}
                className="advisor-chart-approved"
              />

              <polyline
                points={getPoints('pending')}
                className="advisor-chart-pending"
              />

              {monthlyData.map((item, index) => {
                const x = 30 + index * (chartWidth - 60) / 4;

                const approvedY = chartHeight - 15 -
                  (item.approved / maxValue) * (chartHeight - 35);

                const pendingY = chartHeight - 15 -
                  (item.pending / maxValue) * (chartHeight - 35);

                return (
                  <g key={item.key}>
                    <circle
                      cx={x}
                      cy={approvedY}
                      r="4"
                      className="advisor-chart-approved-dot"
                    />
                    <circle
                      cx={x}
                      cy={pendingY}
                      r="4"
                      className="advisor-chart-pending-dot"
                    />
                    <text
                      x={x}
                      y="169"
                      textAnchor="middle"
                      className="advisor-chart-label"
                    >
                      {item.label}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

      </section>

      {/* AKTIVITAS TERBARU */}
      <section className="advisor-dash-panel advisor-dash-activity">
        <div className="advisor-dash-panel-heading">
          <div>
            <h2>
              <CalendarDays size={19} />
              Aktivitas Terbaru
            </h2>
            <p>Aktivitas mahasiswa bimbingan yang tercatat.</p>
          </div>

          <Link to="/?tab=roadmap">Lihat antrean →</Link>
        </div>

        {recentActivity.length ? (
          <div className="advisor-dash-activity-list">
            {recentActivity.map(item => {
              const status = String(item.status || '');
              const requirement = requirements.find(
                r => r.id === item.requirement
              );

              return (
                <Link
                  to="/?tab=roadmap"
                  key={item.id}
                  className="advisor-dash-activity-item"
                >
                  <span className={`activity-icon ${status === 'Disetujui'
                      ? 'green'
                      : status === 'Ditolak'
                        ? 'red'
                        : 'blue'
                    }`}>
                    {getActivityIcon(status)}
                  </span>

                  <div>
                    <strong>{getActivityTitle(status)}</strong>
                    <small>{formatDate(String(item.created || ''))}</small>
                    <p>
                      {requirement?.title || 'Persyaratan akademik'}
                      {' · '}
                      {getStudentName(String(item.owner))}
                    </p>
                  </div>
                </Link>
              );
            })}
          </div>
        ) : (
          <div className="advisor-dash-empty">
            <Activity size={30} />
            <strong>Belum ada aktivitas pengajuan</strong>
            <p>Aktivitas mahasiswa bimbingan akan muncul di sini.</p>
          </div>
        )}
      </section>

    </div>
  );
}
