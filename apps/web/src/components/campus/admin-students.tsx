import '@/components/campus/advisor-students.css';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router';
import { BarChart3, Check, Clock, Download, Users } from 'lucide-react';
import type { RecordModel } from 'pocketbase';
import { pocketbaseClient as pb } from '@/lib/pocketbase-client';
import { AccountAvatar } from '@/components/campus/account-avatar';
import { AdminAddStudent } from '@/components/campus/admin-add-student';
import { AdminStudentCohort } from '@/components/campus/admin-student-cohort';
import { usePocketbaseRecords } from '@/hooks/use-pocketbase-records';
import { studentProgress } from '@/lib/admin-progress';
import { formatDate } from '@/lib/intl-format';
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogAction, AlertDialogCancel, } from '@/components/ui/alert-dialog';

type Props = { students:RecordModel[]; requirements:RecordModel[]; evidence:RecordModel[]; loading:boolean; error:boolean; reload:()=>void };
const csvCell = (value: unknown) => { let text=String(value ?? ''); if (/^[\s]*[=+\-@]/.test(text)) text="'"+text; return '"'+text.replace(/"/g,'""')+'"'; };

export function AdminStudents({students,requirements,evidence,loading,error,reload}:Props) {
 const [params,setParams]=useSearchParams();
 const [query,setQuery]=useState(''); const [year,setYear]=useState('all'); const [status,setStatus]=useState('all'); const [sort,setSort]=useState('newest');
 const [filters,setFilters]=useState({query:'',year:'all',status:'all',sort:'newest'});
 const [matchedIds,setMatchedIds]=useState<string[] | null>(null); const [searchError,setSearchError]=useState(''); const [searching,setSearching]=useState(false);
 const [message, setMessage] = useState('');
 const [busy, setBusy] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  // Pesan dari halaman sebelumnya tidak ikut tampil saat pindah mahasiswa/daftar.
  useEffect(() => { setMessage(''); }, [params.get('student')]);
 const learners=students.filter(s=>s.role==='mahasiswa'); const lecturers=students.filter(s=>s.role==='dosen');
 const selected=learners.find(s=>s.id===params.get('student'));
 const activityFilter=pb.filter('owner = {:owner}',{owner:selected?.id||''});
 const posts=usePocketbaseRecords('posts',{enabled:!!selected,filter:activityFilter});
 const replies=usePocketbaseRecords('replies',{enabled:!!selected,filter:activityFilter});
 const years=Array.from(new Set(learners.map(s=>String(s.angkatan||'')).filter(Boolean))).sort().reverse();
 const filtered=learners.filter(s=>(!filters.query.trim() || matchedIds?.includes(s.id))&&(filters.year==='all'||s.angkatan===filters.year)&&(filters.status==='all'||(filters.status==='verified'?Boolean(s.verified):!s.verified))).slice().sort((a,b)=>filters.sort==='name'?String(a.name||'').localeCompare(String(b.name||''),'id'):filters.sort==='oldest'?String(a.created||'').localeCompare(String(b.created||'')):String(b.created||'').localeCompare(String(a.created||'')));
 const average=learners.length?Math.round(learners.reduce((sum,s)=>sum+studentProgress(s.id,requirements,evidence).percent,0)/learners.length):0;
 async function apply(e:FormEvent<HTMLFormElement>){e.preventDefault();setSearchError('');setSearching(true);try{const term=query.trim();if(term){const names=await pb.collection('users').getFullList({filter:pb.filter("role = 'mahasiswa' && (name ~ {:q} || nim ~ {:q})",{q:term}),requestKey:null});let emailResults:RecordModel[]=[];try{emailResults=await pb.collection('users').getFullList({filter:pb.filter("role = 'mahasiswa' && email ~ {:q}",{q:term}),requestKey:null});}catch{setSearchError('Pencarian email dibatasi pengaturan privasi. Hasil nama dan NIM tetap ditampilkan.');}setMatchedIds([...new Set([...names,...emailResults].map(item=>item.id))]);}else setMatchedIds(null);setFilters({query:term,year,status,sort});}catch{setSearchError('Pencarian mahasiswa tidak dapat dilakukan. Silakan coba lagi.');}finally{setSearching(false);}}
 function download(){const rows=[['Nama','NIM','Email','Angkatan','Program Studi','Dosen PA','Status','Progres'],...filtered.map(s=>[s.name,s.nim,s.email,s.angkatan,s.program_studi,lecturers.find(l=>l.id===s.pa)?.name||'',s.verified?'Terverifikasi':'Belum verifikasi',`${studentProgress(s.id,requirements,evidence).percent}%`])]; const blob=new Blob(['\ufeff'+rows.map(row=>row.map(csvCell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='data-mahasiswa.csv';a.click();URL.revokeObjectURL(url);}
 async function assign(id:string,pa:string){setBusy(true);setMessage('');try{await pb.collection('users').update(id,{pa});setMessage('Dosen PA berhasil ditetapkan.');reload();}catch{setMessage('Penetapan Dosen PA gagal. Silakan coba lagi.');}finally{setBusy(false);}}
 async function verifyAccount(student:RecordModel){if(busy)return;setBusy(true);setMessage('');try{const res=await fetch('/api/admin/verify-student',{method:'POST',headers:{'Content-Type':'application/json',Authorization:pb.authStore.token},body:JSON.stringify({id:student.id})});const data=await res.json().catch(()=>({}));if(!res.ok)throw new Error(data.error||'Akun gagal diverifikasi.');reload();setMessage(`Akun ${student.name||'mahasiswa'} berhasil diverifikasi. Mahasiswa sudah bisa login.`);}catch(err){setMessage(err instanceof Error&&err.message?`Verifikasi gagal: ${err.message}`:'Verifikasi gagal. Coba lagi.');}finally{setBusy(false);}}
 async function downloadEvidence(record:RecordModel){setMessage('');try{const token=await pb.files.getToken();const a=document.createElement('a');a.href=pb.files.getURL(record,record.file,{token});a.target='_blank';a.rel='noopener noreferrer';a.download=record.file;document.body.appendChild(a);a.click();a.remove();}catch{setMessage('Bukti tidak dapat diunduh. Silakan coba lagi.');}}
  async function remove(id: string) {
    if (busy) return;

    setBusy(true);
    setMessage('');

    try {
      await pb.collection('users').delete(id);

      const next = new URLSearchParams(params);
      next.delete('student');

      setParams(next);
      reload();

      setMessage('Akun mahasiswa berhasil dihapus.');
    } catch {
      setMessage(
        'Akun tidak dapat dihapus. Periksa data terkait dan coba lagi.'
      );
    } finally {
      setBusy(false);
      setConfirmOpen(false);
    }
  }
  if(params.get('student')) {
  if(!selected)return <div className="admin-page"><Link className="admin-back" to="/?tab=students">← Kembali ke Data Mahasiswa</Link><section className="admin-table-card"><p>{loading?'Memuat data mahasiswa…':error?'Data mahasiswa tidak dapat dimuat.':'Mahasiswa tidak ditemukan.'}</p></section></div>;
  const progress=studentProgress(selected.id,requirements,evidence); const advisor=lecturers.find(l=>l.id===selected.pa);
  const groups=Array.from(new Set(requirements.map(r=>String(r.category||'Lainnya'))));
    return <div className="admin-page admin-student-detail"><Link className="admin-back" to="/?tab=students">← Kembali ke Data Mahasiswa</Link><section className="admin-student-hero"><AccountAvatar user={selected} className="admin-large-avatar" /><div className="admin-student-title"><h1>{selected.name || 'Mahasiswa'}</h1><p>Mahasiswa{selected.angkatan ? ` · Angkatan ${selected.angkatan}` : ''}</p><div className="admin-student-tags"><span>NIM {selected.nim || '—'}</span><span>{selected.email || '—'}</span><span className={selected.verified ? 'verified' : 'unverified'}>{selected.verified ? '✓ Terverifikasi' : 'Belum verifikasi'}</span></div></div><div className="admin-student-actions">{!selected.verified&&<button className="admin-verify-button" disabled={busy} onClick={() => void verifyAccount(selected)}><Check size={15}/> {busy?'Memproses…':'Verifikasi akun'}</button>}<button className="admin-outline-danger" disabled={busy} onClick={() => setConfirmOpen(true)} > Hapus akun </button></div></section>{message&&<p className={message.includes('gagal')||message.includes('tidak dapat')?'error':'success'} role="status">{message}</p>}{error&&<p className="error" role="alert">Sebagian data akademik belum dapat dimuat. Coba muat ulang halaman.</p>}
   <div className="admin-detail-grid"><div><section className="admin-detail-card"><h2>Informasi Akademik</h2><dl className="admin-info"><div><dt>Program studi</dt><dd>{selected.program_studi||'—'}</dd></div><div><dt>Angkatan</dt><dd>{selected.angkatan||'—'}</dd></div><div><dt>NIM</dt><dd>{selected.nim||'—'}</dd></div><div><dt>Terdaftar sejak</dt><dd>{selected.created?formatDate(selected.created,{locale:'id-ID',dateStyle:'medium'}):'—'}</dd></div></dl><AdminStudentCohort key={selected.id} student={selected} onSaved={reload}/></section><section className="admin-detail-card"><h2>Dosen Pembimbing Akademik</h2><p>Dosen PA saat ini: <strong>{advisor?.name||'Belum ditetapkan'}</strong></p><label htmlFor="student-pa">Tetapkan Dosen PA</label><select id="student-pa" value={selected.pa||''} disabled={busy} onChange={e=>void assign(selected.id,e.target.value)}><option value="">Belum ditetapkan</option>{lecturers.filter(l=>!l.disabled).map(l=><option key={l.id} value={l.id}>{l.name||l.email}{l.nidn?` · ${l.nidn}`:''}</option>)}</select><Link className="admin-inline-link" to="/?tab=lecturers">Kelola Dosen PA →</Link></section><section className="admin-detail-card"><h2>Aktivitas Community</h2>{posts.error||replies.error?<p>Aktivitas belum dapat dimuat.</p>:posts.isLoading||replies.isLoading?<p>Memuat aktivitas…</p>:<div className="admin-activity-stats"><div><b>{posts.records.filter(p=>p.kind!=='event').length}</b><small>Diskusi</small></div><div><b>{posts.records.filter(p=>p.kind==='event').length}</b><small>Event dibuat</small></div><div><b>{replies.records.length}</b><small>Komentar</small></div></div>}</section></div><section className="admin-detail-card"><h2>Progres Roadmap</h2><div className="admin-progress-heading"><strong>{progress.percent}%</strong><span>{progress.done} dari {requirements.length} persyaratan selesai</span></div><div className="admin-progress-bar"><span style={{width:`${progress.percent}%`}}/></div>{groups.map(group=><div className="admin-progress-group" key={group}><h3>{group.toLocaleUpperCase('id')}</h3>{requirements.filter(r=>String(r.category||'Lainnya')===group).map(r=>{const item=progress.latest.get(r.id);return <div className="admin-progress-item" key={r.id}><span className={item?.status==='Disetujui'?'admin-check done':'admin-check'}><Check size={14}/></span><span>{r.title}{item?.note&&<small>Catatan PA: {item.note}</small>}</span><small>{item?.status||'Belum'}{item?.file&&<button className="admin-download-evidence" onClick={()=>void downloadEvidence(item)}>Unduh bukti</button>}</small></div>})}</div>)}{!requirements.length&&<p className="admin-empty">Belum ada persyaratan roadmap.</p>}</section></div>

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent className="rounded-2xl max-w-sm">
          <AlertDialogHeader>
            <div className="mx-auto mb-2 flex h-14 w-14 items-center justify-center rounded-full bg-red-100 text-red-600">
              <Users size={26} />
            </div>

            <AlertDialogTitle className="text-center">
              Hapus Akun Mahasiswa?
            </AlertDialogTitle>

            <AlertDialogDescription className="text-center">
              Apakah kamu yakin ingin menghapus akun mahasiswa
              <strong> {selected.name || 'Mahasiswa'}</strong>?
              Tindakan ini tidak dapat dibatalkan.
            </AlertDialogDescription>
          </AlertDialogHeader>

          <AlertDialogFooter className="sm:flex-row sm:justify-center gap-2">
            <AlertDialogCancel disabled={busy}>
              Batal
            </AlertDialogCancel>

            <AlertDialogAction
              disabled={busy}
              className="bg-red-600 hover:bg-red-700 text-white"
              onClick={(event) => {
                event.preventDefault();
                void remove(selected.id);
              }}
            >
              {busy ? 'Menghapus...' : 'Ya, Hapus'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

  </div>;
 }
 return <div className="admin-page admin-students"><div className="admin-heading"><div><h1>Data Mahasiswa</h1><p>Pantau akun, status verifikasi, dan progres roadmap setiap mahasiswa.</p></div><div className="admin-heading-actions"><AdminAddStudent lecturers={lecturers} onCreated={reload}/><Link className="button admin-outline" to="/?tab=student-accounts">Kelola akun & PA per angkatan</Link><button className="button admin-outline" onClick={download} disabled={loading||error}><Download size={16}/> Unduh CSV</button></div></div>
 <div className="admin-stats"><div className="admin-stat"><span className="admin-icon blue"><Users size={19}/></span><div><strong>{error?'—':loading?'…':learners.length}</strong><small>Total mahasiswa</small></div></div><div className="admin-stat"><span className="admin-icon green"><Check size={19}/></span><div><strong>{error?'—':loading?'…':learners.filter(s=>s.verified).length}</strong><small>Terverifikasi</small></div></div><div className="admin-stat"><span className="admin-icon orange"><Clock size={19}/></span><div><strong>{error?'—':loading?'…':learners.filter(s=>!s.verified).length}</strong><small>Belum verifikasi</small></div></div><div className="admin-stat"><span className="admin-icon purple"><BarChart3 size={19}/></span><div><strong>{error?'—':loading?'…':`${average}%`}</strong><small>Rata-rata progres roadmap</small></div></div></div>
 <form className="admin-filter" onSubmit={apply}><input aria-label="Cari nama, NIM, atau email" placeholder="Cari nama, NIM, atau email…" value={query} onChange={e=>setQuery(e.target.value)}/><select aria-label="Filter angkatan" value={year} onChange={e=>setYear(e.target.value)}><option value="all">Semua angkatan</option>{years.map(y=><option key={y}>{y}</option>)}</select><select aria-label="Filter status" value={status} onChange={e=>setStatus(e.target.value)}><option value="all">Semua status</option><option value="verified">Terverifikasi</option><option value="unverified">Belum verifikasi</option></select><select aria-label="Urutkan mahasiswa" value={sort} onChange={e=>setSort(e.target.value)}><option value="newest">Terbaru daftar</option><option value="oldest">Terlama daftar</option><option value="name">Nama A–Z</option></select><button className="button primary" disabled={searching}>{searching?'Mencari…':'Terapkan'}</button></form>
 {searchError&&<p className="error" role="alert">{searchError}</p>}{!loading&&!error&&learners.some(s=>!s.email)&&<p className="admin-privacy-note">Sebagian email tidak ditampilkan sesuai pengaturan privasi akun.</p>}<p className="admin-list-count">{error?'Jumlah mahasiswa tidak tersedia.':loading?'Memuat data mahasiswa…':`Menampilkan ${filtered.length} dari ${learners.length} mahasiswa · ${requirements.length} persyaratan roadmap aktif`}</p>{message&&<p className={message.includes('tidak dapat')||message.includes('gagal')?'error':'success'} role="status">{message}</p>}{error?<p className="error" role="alert">Data mahasiswa atau roadmap tidak dapat dimuat. Coba muat ulang halaman.</p>:<section className="admin-student-table table-wrap"><table className="admin-table"><thead><tr><th>Mahasiswa</th><th>NIM</th><th>Angkatan</th><th>Program Studi</th><th>Progres Roadmap</th><th>Status</th><th/></tr></thead><tbody>{filtered.map(s=>{const progress=studentProgress(s.id,requirements,evidence);return <tr key={s.id}><td><div className="admin-student-cell"><AccountAvatar user={s}/><span><strong>{s.name||'Mahasiswa'}</strong><small>{s.email||'—'}</small></span></div></td><td>{s.nim||'—'}</td><td>{s.angkatan||'—'}</td><td>{s.program_studi||'—'}</td><td><div className="admin-table-progress"><div className="admin-progress-bar"><span style={{width:`${progress.percent}%`}}/></div><b>{progress.percent}%</b></div></td><td><span className={`admin-category ${s.verified?'verified':'unverified'}`}>{s.verified?'Terverifikasi':'Belum verifikasi'}</span></td><td><Link className="admin-detail-link" to={`/?tab=students&student=${encodeURIComponent(s.id)}`}>Detail →</Link></td></tr>})}</tbody></table>{!filtered.length&&<p className="admin-empty">{loading?'Memuat data mahasiswa…':'Tidak ada mahasiswa yang cocok.'}</p>}</section>}
 </div>;
}
