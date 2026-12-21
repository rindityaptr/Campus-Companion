import { useEffect, useMemo, useState } from 'react';
import { GraduationCap, BookOpen, Users, CalendarDays, Bell, Lightbulb, FileText, MessageCircle, Upload, Download, ChevronDown, ChevronRight, Clock, UserRound, ClipboardList, CheckCircle2, XCircle, Hourglass, ArrowLeft, Eye, Search, } from 'lucide-react';
import { Link } from 'react-router';
import type { RecordModel } from 'pocketbase';
import { pocketbaseClient as pb } from '@/lib/pocketbase-client';
import { usePocketbaseRecords } from '@/hooks/use-pocketbase-records';
import { RoadmapEvidenceDialog } from '@/components/campus/roadmap-evidence-dialog';
import { academicSettings, calculateAcademic, semesterLabel } from '@/lib/academic-calculation';
import '@/components/campus/roadmap.css';
import '@/components/campus/roadmap-extras.css';
import { useSearchParams } from 'react-router';

const months: Record<string,number>={januari:0,februari:1,maret:2,april:3,mei:4,juni:5,juli:6,agustus:7,september:8,oktober:9,november:10,desember:11,jan:0,feb:1,mar:2,apr:3,jun:5,jul:6,agu:7,sep:8,okt:9,nov:10,des:11};
function deadlineTime(value:string) {
 const iso=value.match(/^(\d{4})-(\d{2})-(\d{2})/); if(iso)return Date.UTC(Number(iso[1]),Number(iso[2])-1,Number(iso[3]),16,59,59);
 const match=value.toLowerCase().match(/(\d{1,2})\s+([a-z]+)\s+(\d{4})/); return match&&months[match[2]]!==undefined?Date.UTC(Number(match[3]),months[match[2]],Number(match[1]),16,59,59):null;
}
async function downloadEvidence(record:RecordModel) {
 const token=await pb.files.getToken(); const link=document.createElement('a'); link.href=pb.files.getURL(record,record.file,{token}); link.target='_blank'; link.rel='noopener noreferrer'; link.download=record.file; document.body.appendChild(link);link.click();link.remove();
}
export function Roadmap({requirements,evidence,user,students,reload,loading}:{requirements:RecordModel[];evidence:RecordModel[];user:RecordModel|null;students:RecordModel[];reload:()=>void;loading:boolean}) {
 const [selected, setSelected] = useState(''); const [error, setError] = useState(''); const [collapsed, setCollapsed] = useState<string[]>([]); const [now, setNow] = useState<number | null>(null); const [selectedRequirement, setSelectedRequirement] = useState(''); const [selectedEvidence, setSelectedEvidence] = useState<RecordModel | null>(null); const [verificationStatus, setVerificationStatus] = useState(''); const [previewToken, setPreviewToken] = useState(''); const [verificationNote, setVerificationNote] = useState(''); const [savingVerification, setSavingVerification] = useState(false);
 const [loadingLatestEvidence, setLoadingLatestEvidence] = useState(false);
 const [params,setParams]=useSearchParams(); const requestedRequirement=params.get('requirement');
 useEffect(()=>{if(requestedRequirement&&requirements.some(r=>r.id===requestedRequirement))setSelected(requestedRequirement);},[requestedRequirement,requirements]);
 function closeDetail(){setSelected('');if(requestedRequirement){const next=new URLSearchParams(params);next.delete('requirement');setParams(next,{replace:true});}}
 function openDetail(id:string){if(requestedRequirement&&requestedRequirement!==id){const next=new URLSearchParams(params);next.delete('requirement');setParams(next,{replace:true});}setSelected(id);}
 const settings=usePocketbaseRecords('settings',{enabled:!!user,realtime:true,sort:'created,id'});
 useEffect(()=>{setNow(Date.now());const timer=window.setInterval(()=>setNow(Date.now()),60000);return()=>window.clearInterval(timer);},[]);
 const staff=user?.role==='dosen'||user?.role==='admin';
 const academic = settings.records[0] ? calculateAcademic(user?.angkatan, academicSettings(settings.records[0]), now) : null;
 const mine=useMemo(()=>evidence.filter(e=>e.owner===user?.id).sort((a,b)=>String(b.updated||'').localeCompare(String(a.updated||''))),[evidence,user?.id]);
 const latest=(id:string)=>mine.find(e=>e.requirement===id);
 const done=requirements.filter(r=>latest(r.id)?.status==='Disetujui').length;
 const percent=requirements.length?Math.round(done/requirements.length*100):0;
 const pending=requirements.filter(r=>latest(r.id)?.status!=='Disetujui');
 const rejected=pending.filter(r=>latest(r.id)?.status==='Ditolak').length;
 const deadlineOf=(r:RecordModel)=>academic?.deadline||String(r.deadline||'');
 const deadlineTimeOf=(r:RecordModel)=>academic?academic.deadlineTime:deadlineTime(String(r.deadline||''));
 const late=pending.filter(r=>{const deadline=deadlineTimeOf(r);return deadline!==null&&now!==null&&deadline<now;}).length;
 const advisor=students.find(s=>s.id===user?.pa);
 async function verify(id:string,status:string,note:string){setError('');try{await pb.collection('evidence').update(id,{status,note});reload();}catch{setError('Verifikasi gagal. Pastikan mahasiswa adalah bimbingan Anda dan catatan terisi.');}}
 async function download(record:RecordModel){setError('');try{await downloadEvidence(record);}catch{setError('Bukti tidak dapat diunduh. Silakan coba lagi.');}}
 // Hasil pencarian (?requirement=...) langsung membuka antrean persyaratan itu untuk dosen/admin.
 useEffect(()=>{if(staff&&requestedRequirement){setSelectedRequirement(requestedRequirement);setSelectedEvidence(null);}},[staff,requestedRequirement]);

  if (staff) {
    const assignedStudents = students.filter(
      s => s.role === 'mahasiswa' && s.pa === user?.id
    );

    const assignedIds = new Set(assignedStudents.map(s => s.id));

    const advisorEvidence = evidence.filter(
      e => assignedIds.has(String(e.owner))
    );

    const submittedEvidence = advisorEvidence.filter(e => Boolean(e.file));

    const approvedCount = advisorEvidence.filter(
      e => e.status === 'Disetujui'
    ).length;

    const rejectedCount = advisorEvidence.filter(
      e => e.status === 'Ditolak'
    ).length;

    const waitingCount = advisorEvidence.filter(
      e => !e.status || e.status === 'Menunggu Verifikasi'
    ).length;

    const selectedRequirementRecord = requirements.find(
      r => r.id === selectedRequirement
    );

    const requirementEvidence = submittedEvidence.filter(
      e => e.requirement === selectedRequirement
    );

    const selectedStudent = selectedEvidence
      ? assignedStudents.find(s => s.id === selectedEvidence.owner)
      : undefined;

    const latestSelectedEvidence = selectedEvidence
      ? evidence.find(e => e.id === selectedEvidence.id)
      : undefined;
    const evidenceFileChanged = !!selectedEvidence && !!latestSelectedEvidence
      && latestSelectedEvidence.file !== selectedEvidence.file;
    const staleEvidenceMessage = 'Mahasiswa baru saja mengganti bukti. Buka ulang dan periksa file terbaru.';

    async function loadLatestEvidence() {
      if (!selectedEvidence) return;
      setError('');
      setLoadingLatestEvidence(true);
      try {
        const latestRecord = await pb.collection('evidence').getOne(selectedEvidence.id);
        const token = await pb.files.getToken();
        setSelectedEvidence(latestRecord);
        setPreviewToken(token);
        reload();
      } catch {
        setError('Gagal memuat bukti terbaru. Silakan coba lagi.');
      } finally {
        setLoadingLatestEvidence(false);
      }
    }

    async function saveVerification() {
      if (!selectedEvidence || loadingLatestEvidence) return;

      setError('');
      if (evidenceFileChanged) {
        setError(staleEvidenceMessage);
        return;
      }
      if (verificationStatus !== 'Disetujui' && verificationStatus !== 'Ditolak') {
        setError('Pilih keputusan verifikasi: Disetujui atau Ditolak.');
        return;
      }
      if (!verificationNote.trim()) {
        setError('Catatan verifikasi wajib diisi agar mahasiswa tahu hasilnya.');
        return;
      }

      setSavingVerification(true);

      try {
        await pb.collection('evidence').update(selectedEvidence.id, {
          status: verificationStatus,
          note: verificationNote,
          reviewed_file: selectedEvidence.file,
        });

        setSelectedEvidence(null);
        setVerificationNote('');
        setVerificationStatus('');

        reload();
      } catch (err) {
        const pbError = err as { response?: { message?: string } };
        setError(pbError.response?.message || 'Gagal menyimpan verifikasi. Silakan coba lagi.');
        if (pbError.response?.message === staleEvidenceMessage) reload();
      } finally {
        setSavingVerification(false);
      }
    }

    return (
      <div className="advisor-verification">
        <div className="advisor-verification-heading">
          <div>
            <div className="eyebrow">LANGKAH MENUJU KELULUSAN</div>
            <h1>Antrean Verifikasi</h1>
            <p>
              Tinjau bukti mahasiswa bimbingan dan berikan keputusan verifikasi.
            </p>
          </div>
        </div>

        {error && (
          <p className="error" role="alert">{error}</p>
        )}

        {loading && (
          <p className="roadmap-loading">Memuat data verifikasi...</p>
        )}

        {/* ANALISIS DATA */}
        <div className="advisor-verification-stats">
          <div className="advisor-verification-stat">
            <div className="advisor-stat-icon blue">
              <Users size={24} />
            </div>
            <div>
              <small>Total Pengajuan</small>
              <h2>{submittedEvidence.length}</h2>
              <span>Pengajuan mahasiswa</span>
            </div>
          </div>

          <div className="advisor-verification-stat">
            <div className="advisor-stat-icon green">
              <CheckCircle2 size={24} />
            </div>
            <div>
              <small>Disetujui</small>
              <h2>{approvedCount}</h2>
              <span>Pengajuan</span>
            </div>
          </div>

          <div className="advisor-verification-stat">
            <div className="advisor-stat-icon red">
              <XCircle size={24} />
            </div>
            <div>
              <small>Ditolak</small>
              <h2>{rejectedCount}</h2>
              <span>Pengajuan</span>
            </div>
          </div>

          <div className="advisor-verification-stat">
            <div className="advisor-stat-icon orange">
              <Hourglass size={24} />
            </div>
            <div>
              <small>Menunggu</small>
              <h2>{waitingCount}</h2>
              <span>Pengajuan</span>
            </div>
          </div>
        </div>

        {/* TAHAP 1: DAFTAR PERSYARATAN */}
        {!selectedRequirement && (
          <section className="advisor-verification-panel">
            <div className="advisor-panel-heading">
              <ClipboardList size={22} />
              <h2>Daftar Persyaratan</h2>
            </div>

            <p className="advisor-panel-description">
              Pilih salah satu persyaratan untuk melihat mahasiswa
              yang telah mengunggah bukti.
            </p>

            {requirements.map(req => {
              const count = submittedEvidence.filter(
                e => e.requirement === req.id
              ).length;

              return (
                <button
                  type="button"
                  className="advisor-requirement-item"
                  key={req.id}
                  onClick={() => {
                    setSelectedRequirement(req.id);
                    setSelectedEvidence(null);
                  }}
                >
                  <div className="advisor-requirement-icon">
                    <GraduationCap size={23} />
                  </div>

                  <div className="advisor-requirement-copy">
                    <b>{req.title}</b>
                    <small>
                      {count} mahasiswa telah mengunggah
                    </small>
                  </div>

                  <ChevronRight size={20} />
                </button>
              );
            })}

            {!requirements.length && (
              <div className="advisor-verification-empty">
                <FileText size={32} />
                <p>Belum ada persyaratan tersedia.</p>
              </div>
            )}
          </section>
        )}

        {/* TAHAP 2: DAFTAR MAHASISWA */}
        {selectedRequirement && !selectedEvidence && (
          <section className="advisor-verification-panel">

            <button
              type="button"
              className="advisor-back-button"
              onClick={() => setSelectedRequirement('')}
            >
              <ArrowLeft size={17} />
              Kembali ke daftar persyaratan
            </button>

            <div className="advisor-panel-heading">
              <GraduationCap size={22} />
              <h2>
                {selectedRequirementRecord?.title || 'Persyaratan'}
              </h2>
            </div>

            <p className="advisor-panel-description">
              Daftar mahasiswa yang telah mengunggah bukti persyaratan ini.
            </p>

            <div className="advisor-student-submission-list">

              {requirementEvidence.map(e => {
                const student = assignedStudents.find(
                  s => s.id === e.owner
                );

                return (
                  <button
                    type="button"
                    className="advisor-submission-student"
                    key={e.id}
                    onClick={() => {
                      setSelectedEvidence(e);
                      setVerificationStatus(e.status === 'Disetujui' || e.status === 'Ditolak' ? e.status : '');
                      setPreviewToken('');
                      void pb.files.getToken().then(setPreviewToken).catch(() => setPreviewToken(''));
                      setVerificationNote(e.note || '');
                    }}
                  >
                    <div className="advisor-student-avatar">
                      <UserRound size={22} />
                    </div>

                    <div className="advisor-student-copy">
                      <b>{student?.name || 'Mahasiswa'}</b>
                      <small>
                        NIM {student?.nim || 'Belum tersedia'}
                      </small>
                    </div>

                    <span className={`advisor-submission-status ${e.status === 'Disetujui'
                        ? 'approved'
                        : e.status === 'Ditolak'
                          ? 'rejected'
                          : 'waiting'
                      }`}>
                      {e.status || 'Menunggu Verifikasi'}
                    </span>

                    <ChevronRight size={20} />
                  </button>
                );
              })}

            </div>

            {!requirementEvidence.length && (
              <div className="advisor-verification-empty">
                <FileText size={32} />
                <p>Belum ada mahasiswa yang mengunggah bukti untuk persyaratan ini.</p>
              </div>
            )}
          </section>
        )}

        {/* TAHAP 3: DETAIL PENGAJUAN */}
        {selectedRequirement && selectedEvidence && (
          <section className="advisor-verification-panel">

            <button
              type="button"
              className="advisor-back-button"
              onClick={() => {
                setSelectedEvidence(null);
                setVerificationNote('');
                setVerificationStatus('');
              }}
            >
              <ArrowLeft size={17} />
              Kembali ke daftar mahasiswa
            </button>

            <div className="advisor-detail-heading">
              <div>
                <div className="advisor-panel-heading">
                  <Eye size={22} />
                  <h2>Detail Pengajuan</h2>
                </div>
              </div>
            </div>

            <div className="advisor-detail-student">
              <div className="advisor-student-avatar large">
                <UserRound size={28} />
              </div>

              <div>
                <h3>{selectedStudent?.name || 'Mahasiswa'}</h3>
                <p>NIM {selectedStudent?.nim || 'Belum tersedia'}</p>
              </div>
            </div>

            <div className="advisor-detail-requirement">
              <small>Persyaratan</small>
              <b>{selectedRequirementRecord?.title || 'Persyaratan'}</b>
            </div>


            <div className="advisor-detail-document">
              <h3>Bukti Pengajuan</h3>

              {evidenceFileChanged && (
                <div role="alert">
                  <p className="error">{staleEvidenceMessage}</p>
                  <button
                    type="button"
                    className="button light"
                    disabled={loadingLatestEvidence || savingVerification}
                    onClick={() => void loadLatestEvidence()}
                  >
                    {loadingLatestEvidence ? 'Memuat…' : 'Muat file terbaru'}
                  </button>
                </div>
              )}

              {selectedEvidence.file ? (
                                <div className="advisor-evidence-preview">
                  <div className="advisor-evidence-filebar">
                    <FileText size={18} />
                    <span title={String(selectedEvidence.file)}>{String(selectedEvidence.file)}</span>
                    <button
                      type="button"
                      className="button light"
                      onClick={() => void download(selectedEvidence)}
                    >
                      <Eye size={16} /> Buka file
                    </button>
                  </div>
                  {/\.(jpe?g|png)$/i.test(String(selectedEvidence.file)) && previewToken ? (
                    <button
                      type="button"
                      className="advisor-evidence-image"
                      onClick={() => void download(selectedEvidence)}
                      aria-label="Buka bukti dalam ukuran penuh"
                    >
                      <img
                        src={pb.files.getURL(selectedEvidence, String(selectedEvidence.file), { token: previewToken })}
                        alt="Bukti pengajuan mahasiswa"
                      />
                    </button>
                  ) : (
                    <p className="advisor-evidence-note">Pratinjau hanya tersedia untuk gambar. Tekan "Buka file" untuk melihat dokumen.</p>
                  )}
                </div>
              ) : (
                <p>File bukti belum tersedia.</p>
              )}
            </div>


            <div className="advisor-verification-form">
              <label>
                Keputusan Verifikasi

                <select
                  value={verificationStatus}
                  onChange={e => {
                    const value = e.target.value;
                    setVerificationStatus(value);
                    if (value === 'Disetujui' && !verificationNote.trim()) {
                      setVerificationNote('Bukti sudah sesuai persyaratan.');
                    }
                  }}
                >
                  <option value="" disabled>Pilih keputusan…</option>
                  <option value="Disetujui">Disetujui</option>
                  <option value="Ditolak">Ditolak</option>
                </select>
              </label>

              <label>
                Catatan untuk mahasiswa (wajib)

                <textarea
                  value={verificationNote}
                  onChange={e => setVerificationNote(e.target.value)}
                  placeholder="Tambahkan catatan atau masukan untuk mahasiswa..."
                  maxLength={1000}
                  rows={5}
                />

                <small>
                  {verificationNote.length}/1000 karakter
                </small>
              </label>

              <button
                type="button"
                className="button primary advisor-save-verification"
                disabled={savingVerification || loadingLatestEvidence || evidenceFileChanged}
                onClick={() => void saveVerification()}
              >
                <FileText size={17} />
                {savingVerification
                  ? 'Menyimpan...'
                  : 'Simpan Perubahan'}
              </button>
            </div>
          </section>
        )}
      </div>
    );
  }

 const groups=[{name:'Akademik',items:requirements.filter(r=>String(r.category||'').toLowerCase()==='akademik'),icon:BookOpen},{name:'Non-Akademik',items:requirements.filter(r=>String(r.category||'').toLowerCase()!=='akademik'),icon:Users}];
 const current=requirements.find(r=>r.id===selected); const currentEvidence=latest(selected);
 const nearest=pending.map(r=>({r,time:deadlineTime(String(r.deadline||''))})).filter((x):x is {r:RecordModel;time:number}=>x.time!==null).sort((a,b)=>a.time-b.time)[0];
  return <div className="roadmap-view">{error && <p className="error" role="alert">{error}</p>}{loading && <p className="roadmap-loading" role="status">Memuat data roadmap…</p>}<div className="roadmap-grid"><div><section className="roadmap-hero"><div className="roadmap-cap"><GraduationCap size={29} /></div><div><small>Graduation Roadmap</small><h1>Persyaratan Kelulusan</h1><p>Lengkapi seluruh aktivitas dan dokumen yang dibutuhkan untuk meraih gelar sarjana. Setiap langkah membawamu lebih dekat ke momen kelulusan!</p></div><div className="roadmap-art roadmap-art-svg" aria-hidden="true"><svg viewBox="0 0 220 160" width="220" height="160" xmlns="http://www.w3.org/2000/svg"><circle cx="116" cy="82" r="72" fill="#f3ecdf" /><circle cx="34" cy="30" r="3" fill="#d48a2c" opacity=".55" /><circle cx="204" cy="34" r="4" fill="#d48a2c" opacity=".45" /><path d="M200 104l3 6 6 3-6 3-3 6-3-6-6-3 6-3z" fill="#d48a2c" opacity=".7" /><path d="M26 112l2 4 4 2-4 2-2 4-2-4-4-2 4-2z" fill="#2f528f" opacity=".35" /><g transform="translate(70 58)"><path d="M0 24 46 2l46 22z" fill="#e2d8c6" /><circle cx="46" cy="15" r="4" fill="#fffdf8" /><rect x="2" y="24" width="88" height="7" rx="2" fill="#d6cab4" /><rect x="10" y="33" width="8" height="46" rx="2" fill="#ebe3d4" /><rect x="28" y="33" width="8" height="46" rx="2" fill="#ebe3d4" /><rect x="56" y="33" width="8" height="46" rx="2" fill="#ebe3d4" /><rect x="74" y="33" width="8" height="46" rx="2" fill="#ebe3d4" /><rect x="40" y="52" width="12" height="27" rx="6" fill="#d6cab4" /><rect x="-4" y="79" width="100" height="8" rx="2" fill="#d6cab4" /></g><g transform="translate(78 8) rotate(-10)"><path d="M0 16 38 0l38 16-38 16z" fill="#1b2333" /><path d="M16 23v13c0 6 10 10 22 10s22-4 22-10V23L38 32z" fill="#2a3448" /><path d="M69 19v20" stroke="#d48a2c" strokeWidth="2.5" strokeLinecap="round" /><circle cx="69" cy="41" r="3.5" fill="#d48a2c" /><circle cx="38" cy="16" r="2.5" fill="#d48a2c" /></g><g transform="translate(132 118) rotate(-8)"><rect x="0" y="0" width="70" height="22" rx="11" fill="#fffdf8" stroke="#e2d8c6" strokeWidth="2" /><circle cx="11" cy="11" r="8" fill="#f3ecdf" stroke="#e2d8c6" strokeWidth="2" /><rect x="30" y="0" width="9" height="22" fill="#d48a2c" /><path d="M30 22l-4 11 8.5-4.5L43 33l-4-11z" fill="#b8742a" /></g></svg></div></section>
 <section className="roadmap-overview"><div className="roadmap-ring" style={{background:`conic-gradient(#2179ed ${percent}%, #e2e8f0 0)`}}><span>{done}/{requirements.length}</span></div><div className="roadmap-overview-main"><h2>Persyaratan Kelulusan {academic&&<small className="roadmap-semester">Semester {semesterLabel(academic.semester, academic.totalSemesters)}</small>}</h2><p>{done} dari {requirements.length} aktivitas telah diselesaikan</p><div className="roadmap-bar"><span style={{width:`${percent}%`}}/></div></div><strong>{percent}%</strong><div className="roadmap-academic-dates"><div className="roadmap-date"><CalendarDays size={20}/><span>Batas sebelum sidang<br/><b>{settings.isLoading?'Memuat…':academic?.deadline||'Belum tersedia'}</b></span></div><div className="roadmap-date"><CalendarDays size={20}/><span>Perkiraan kelulusan<br/><b>{settings.isLoading?'Memuat…':academic?.graduation||'Belum tersedia'}</b></span></div></div></section>{settings.error?<p className="roadmap-academic-error" role="alert">Pengaturan akademik tidak dapat dimuat. Muat ulang halaman untuk mencoba lagi.</p>:!settings.isLoading&&!settings.records.length?<p className="roadmap-academic-error">Pengaturan akademik belum tersedia. Hubungi Admin.</p>:!settings.isLoading&&!academic?<p className="roadmap-academic-error">Lengkapi angkatan dengan tahun empat digit di profil untuk melihat perhitungan akademik.</p>:null}
 {groups.map(({name,items,icon:Icon})=>{const count=items.filter(r=>latest(r.id)?.status==='Disetujui').length;return <section className="roadmap-group" key={name}><button className="roadmap-group-head" onClick={()=>setCollapsed(c=>c.includes(name)?c.filter(x=>x!==name):[...c,name])} aria-expanded={!collapsed.includes(name)}><span className="roadmap-group-icon"><Icon size={19}/></span><span><b>{name}</b><small>{count} dari {items.length} aktivitas</small></span><em>{items.length?Math.round(count/items.length*100):0}%</em><ChevronDown size={17}/></button>{!collapsed.includes(name)&&items.map(r=>{const e=latest(r.id);const complete=e?.status==='Disetujui';return <div className="roadmap-item" key={r.id}><button type="button" className={complete?'roadmap-check checked':'roadmap-check'} aria-label={`${r.title}: ${complete?'selesai':'belum selesai'}. Buka detail bukti`} onClick={()=>openDetail(r.id)}>{complete?'✓':''}</button><div className="roadmap-item-copy"><b>{r.title}</b><small>{r.description}</small>{e?.file&&<small className="roadmap-file"><FileText size={12}/> Bukti: {e.file}</small>}{e?.status==='Ditolak'&&<small className="roadmap-rejected">Ditolak Dosen PA — perbaiki lalu unggah ulang</small>}{e?.note&&<small>Catatan PA: {e.note}</small>}</div><span className={`roadmap-status ${complete?'is-done':e?.status==='Ditolak'?'is-rejected':''}`}>{e?.status||'Belum'}</span><small className="roadmap-deadline">Batas {deadlineOf(r)||'—'}</small><button className="roadmap-upload" onClick={()=>openDetail(r.id)}><Upload size={13}/> {e?'Detail / Ganti':'Upload'}</button></div>})}{!collapsed.includes(name)&&!items.length&&<p className="roadmap-empty">Belum ada persyaratan dalam kategori ini.</p>}</section>})}</div>
 <aside><section className="roadmap-side roadmap-advisor"><h2><UserRound size={19}/> Dosen PA</h2>{advisor?<><b>{advisor.name||'Dosen PA'}</b>{advisor.email&&<a href={`mailto:${advisor.email}`}>{advisor.email}</a>}<p>Bukti yang kamu unggah akan diverifikasi oleh Dosen PA.</p></>:<p>Dosen PA belum ditetapkan. Hubungi Admin untuk penugasan.</p>}</section><section className="roadmap-side"><h2><GraduationCap size={19}/> Ringkasan Progress</h2><div className="roadmap-side-progress"><div className="roadmap-ring large" style={{background:`conic-gradient(#2179ed ${percent}%, #e2e8f0 0)`}}><span>{percent}%</span></div><div><p><i className="dot green-dot"/> Selesai <b>{done}</b></p><p><i className="dot orange-dot"/> Terlambat <b>{late}</b></p><p><i className="dot blue-dot"/> Belum selesai <b>{requirements.length-done}</b></p>{rejected>0&&<p>Ditolak PA <b>{rejected}</b></p>}<p className="total">Total Aktivitas <b>{requirements.length}</b></p></div></div></section>
 <section className="roadmap-side"><h2><Bell size={19}/> Pengingat</h2>{nearest&&<div className="roadmap-countdown"><small>Tenggat persyaratan berikutnya</small><strong>{now===null?'…':nearest.time<now?'0':Math.ceil((nearest.time-now)/86400000)}</strong><span>{now!==null&&nearest.time<now?'Tenggat terlewat':'hari lagi'} · {nearest.r.deadline}</span><p><b>{nearest.r.title}</b> · {pending.length} persyaratan lagi</p></div>}{pending.slice(0,4).map(r=><button className="reminder-item" key={r.id} onClick={()=>openDetail(r.id)}><span><Clock size={15}/></span><div><small>{latest(r.id)?.status||'Belum selesai'}</small><b>{r.title}</b></div><ChevronRight size={16}/></button>)}{!pending.length&&<p>{loading?'Memuat pengingat…':'Semua persyaratan telah selesai.'}</p>}</section><section className="roadmap-side roadmap-tips"><h2><Lightbulb size={19}/> Tips</h2><p>Untuk aktivitas seperti TOEFL, PKM, atau pelatihan, simpan bukti (sertifikat atau surat keterangan) sejak awal agar mudah diverifikasi oleh pihak kampus saat pendaftaran wisuda.</p></section><section className="roadmap-side roadmap-help"><h2><FileText size={19}/> Butuh Bantuan?</h2><p>Bingung soal persyaratan kelulusan? Tanyakan ke AI Advisor atau hubungi bagian kemahasiswaan.</p><Link to="/?tab=advisor"><MessageCircle size={16}/> Hubungi Sekarang</Link></section></aside></div>
 <RoadmapEvidenceDialog requirement={current&&academic?{...current,deadline:academic.deadline}:current} evidence={currentEvidence} user={user} onClose={closeDetail} onDownload={()=>currentEvidence&&void download(currentEvidence)} reload={reload}/></div>;
}