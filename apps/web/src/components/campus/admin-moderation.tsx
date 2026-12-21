import { useMemo, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router';
import type { RecordModel } from 'pocketbase';
import { Flag, MessageSquare } from 'lucide-react';
import { usePocketbaseRecords } from '@/hooks/use-pocketbase-records';
import { pocketbaseClient as pb } from '@/lib/pocketbase-client';
import { CommunityDetail } from '@/components/campus/community-detail';
import { useConfirm } from '@/components/campus/confirm-dialog';
import '@/components/campus/community.css';
import { formatDate } from '@/lib/intl-format';

/** "Baru saja", "12 jam lalu", "2 hari lalu", lalu tanggal untuk yang lebih lama. */
function timeAgo(value: unknown): string {
 const time = new Date(String(value || '').replace(' ', 'T')).getTime();
 if (Number.isNaN(time)) return '—';
 const minutes = Math.max(0, Math.round((Date.now() - time) / 60000));
 if (minutes < 1) return 'Baru saja';
 if (minutes < 60) return `${minutes} menit lalu`;
 const hours = Math.round(minutes / 60);
 if (hours < 24) return `${hours} jam lalu`;
 const days = Math.round(hours / 24);
 if (days < 7) return `${days} hari lalu`;
 return formatDate(String(value), { locale: 'id-ID', dateStyle: 'medium' });
}

type ReportGroup = { key: string; post?: RecordModel; reply?: RecordModel; reports: RecordModel[] };

export function AdminModeration(){
 const confirm=useConfirm();
 const [params,setParams]=useSearchParams();
 const [tab,setTab]=useState<'reports'|'posts'>(params.get('post')?'posts':'reports');
 const [message,setMessage]=useState(''); const [failed,setFailed]=useState(false); const [busy,setBusy]=useState(false);
 const [draft,setDraft]=useState(''); const [query,setQuery]=useState('');
 const posts=usePocketbaseRecords('posts',{sort:'-created',realtime:true});
 const reports=usePocketbaseRecords('post_reports',{sort:'-created',realtime:true,expand:'owner'});
 const replies=usePocketbaseRecords('replies',{sort:'created',realtime:true});
 const participations=usePocketbaseRecords('event_participations');
 const users=usePocketbaseRecords('users',{});
 const [detail,setDetail]=useState(''); const [fileToken,setFileToken]=useState('');

 const openReports=reports.records.filter(r=>r.status!=='selesai');
 const doneReports=reports.records.filter(r=>r.status==='selesai');
 const selected=params.get('post'); const shownTab=selected?'posts':tab;

 /** Laporan untuk konten yang sama digabung jadi satu kartu. */
 const groups=useMemo(()=>{const map=new Map<string,ReportGroup>();for(const r of openReports){const key=r.reply?`r:${r.reply}`:`p:${r.post}`;const g=map.get(key)||{key,post:posts.records.find(p=>p.id===r.post),reply:r.reply?replies.records.find(rp=>rp.id===r.reply):undefined,reports:[]};g.reports.push(r);map.set(key,g);}return [...map.values()];},[openReports,posts.records,replies.records]);
 const reportCount=(postId:string)=>openReports.filter(r=>r.post===postId&&!r.reply).length;
 const nimOf=(ownerId:unknown)=>{const u=users.records.find(x=>x.id===ownerId);return u?.nim||u?.nidn||'';};
 const author=(record:RecordModel|undefined)=>{if(!record)return 'Pengguna';const nim=nimOf(record.owner);return <><b>{record.author_name||'Pengguna'}</b>{nim&&<span className="mod-nim"> ({nim})</span>}</>;};
 const commentCount=(postId:string)=>replies.records.filter(r=>r.post===postId).length;
 const q=query.trim().toLocaleLowerCase('id');
 const visiblePosts=posts.records.filter(p=>(!selected||p.id===selected)&&(!q||`${p.title||''} ${p.body||''} ${p.author_name||''} ${nimOf(p.owner)}`.toLocaleLowerCase('id').includes(q)));

 function feedback(text:string,isError=false){setMessage(text);setFailed(isError);}
 async function openDetail(post:RecordModel){setDetail(post.id);if(post.image){try{setFileToken(await pb.files.getToken());}catch{feedback('Gambar postingan tidak dapat dimuat.',true);}}}
 async function markDone(list:RecordModel[],resolution:string){for(const r of list)await reports.update(r.id,{status:'selesai',resolution});}

 /** Postingan disembunyikan (bukan dihapus permanen) agar riwayat laporan tetap ada. */
 async function setHidden(post:RecordModel,hide=!post.moderation_hidden){
  if(!(await confirm({title:hide?'Hapus postingan ini dari Community?':'Tampilkan kembali postingan ini?',description:hide?'Postingan tidak lagi terlihat di Community. Komentar dan riwayat laporan tetap tersimpan, dan postingan bisa dipulihkan.':'Postingan akan terlihat lagi di Community.',confirmLabel:hide?'Ya, Hapus':'Ya, Tampilkan',variant:hide?'danger':'default'})))return false;
  setBusy(true);try{await posts.update(post.id,{moderation_hidden:hide});feedback(hide?'Postingan dihapus dari Community.':'Postingan ditampilkan kembali.');return true;}catch{feedback('Status postingan tidak dapat diperbarui.',true);return false;}finally{setBusy(false);}
 }
 async function removeContent(g:ReportGroup){
  if(g.reply){
   if(!(await confirm({title:'Hapus komentar ini?',description:'Komentar dihapus permanen dari Community dan laporannya ditandai selesai.',confirmLabel:'Ya, Hapus',variant:'danger'})))return;
   setBusy(true);try{await markDone(g.reports,'Konten dihapus oleh admin');await replies.remove(g.reply.id);feedback('Komentar dihapus dan laporan ditandai selesai.');}catch{feedback('Komentar tidak dapat dihapus.',true);}finally{setBusy(false);}
   return;
  }
  if(!g.post){feedback('Konten tidak ditemukan.',true);return;}
  const ok=g.post.moderation_hidden||(await setHidden(g.post,true));
  if(!ok)return;
  setBusy(true);try{await markDone(g.reports,'Konten dihapus oleh admin');}catch{feedback('Laporan tidak dapat diperbarui.',true);}finally{setBusy(false);}
 }
 async function ignore(g:ReportGroup){
  if(!(await confirm({title:'Abaikan laporan ini?',description:'Konten tetap tampil di Community. Laporan dipindahkan ke riwayat.',confirmLabel:'Ya, Abaikan',variant:'default'})))return;
  setBusy(true);try{await markDone(g.reports,'Diabaikan, konten sesuai aturan');feedback('Laporan diabaikan.');}catch{feedback('Laporan tidak dapat diperbarui.',true);}finally{setBusy(false);}
 }
 function search(e:FormEvent){e.preventDefault();setQuery(draft);}
 function clearPost(){const next=new URLSearchParams(params);next.delete('post');setTab('posts');setParams(next);}
 function showReports(){const next=new URLSearchParams(params);next.delete('post');setTab('reports');setParams(next);}

 return <div className="admin-page admin-moderation mod-v2">
  <div className="admin-heading"><div><h1>Moderasi Community</h1><p>Tinjau konten yang dilaporkan mahasiswa dan kelola semua postingan Community.</p></div></div>
  <div className="mod-toolbar">
   <div className="admin-mod-tabs"><button className={shownTab==='reports'?'selected':''} onClick={showReports}>Laporan <span className={openReports.length?'has-count':''}>{reports.isLoading?'…':openReports.length}</span></button><button className={shownTab==='posts'?'selected':''} onClick={()=>setTab('posts')}>Semua Postingan <span>{posts.isLoading?'…':posts.records.length}</span></button></div>
   {shownTab==='posts'&&<form className="mod-search" onSubmit={search}><input placeholder="Cari isi postingan atau nama penulis" aria-label="Cari isi postingan atau nama penulis" value={draft} onChange={e=>{setDraft(e.target.value);if(!e.target.value)setQuery('');}}/><button>Cari</button></form>}
  </div>
  {message&&<p className={failed?'error':'success'} role="status">{message}</p>}
  {Boolean(reports.error||posts.error)&&<p className="error" role="alert">Data moderasi tidak dapat dimuat. Coba muat ulang halaman.</p>}

  {shownTab==='reports'?<>
   {reports.isLoading&&!reports.records.length?<div className="admin-reference-empty">Memuat laporan…</div>
   :!groups.length&&!reports.error?<div className="admin-reference-empty">Tidak ada laporan baru. Community sedang aman.</div>
   :groups.map(g=>{const target=g.reply||g.post;const reasons=[...new Set(g.reports.map(r=>String(r.reason||'Lainnya')))];return <article className="mod-report-card" key={g.key}>
    <div className="mod-report-body">
     <div className="mod-meta"><span className="mod-kind">{g.reply?'Komentar':'Postingan'}</span><span>oleh {author(target)} · {target?.created?formatDate(target.created,{locale:'id-ID',dateStyle:'medium'}):'—'}</span>{g.post?.moderation_hidden&&!g.reply&&<span className="mod-hidden-badge">Sudah disembunyikan</span>}</div>
     <p className="mod-text">{g.reply?(g.reply.body||'Komentar tidak dapat ditemukan.'):(g.post?.title||g.post?.body||'Postingan tidak dapat ditemukan.')}</p>
     {g.post&&<button className="mod-link" onClick={()=>void openDetail(g.post!)}>Lihat di Community ↗</button>}
    </div>
    <div className="mod-report-side">
     <span className="mod-report-pill"><Flag size={13}/> {g.reports.length} laporan · terakhir {timeAgo(g.reports[0]?.created)}</span>
     <div className="mod-reasons">{reasons.map(reason=><span key={reason}>{reason}</span>)}</div>
     <div className="mod-report-actions"><button className="mod-danger" disabled={busy||!target} onClick={()=>void removeContent(g)}>Hapus konten</button><button className="mod-outline" disabled={busy} onClick={()=>void ignore(g)}>Abaikan</button></div>
    </div>
   </article>;})}
   {doneReports.length>0&&<details className="mod-history"><summary>Riwayat laporan selesai ({doneReports.length})</summary>{doneReports.map(r=><div key={r.id}><b>{r.reason}</b><small>{r.resolution||'Ditinjau'} · {r.updated?formatDate(r.updated,{locale:'id-ID',dateStyle:'medium'}):'—'}</small></div>)}</details>}
  </>:<>
   {selected&&<p className="mod-filter-note">Menampilkan satu postingan. <button className="mod-link" onClick={clearPost}>Tampilkan semua</button></p>}
   {posts.isLoading&&!posts.records.length?<div className="admin-reference-empty">Memuat postingan…</div>
   :visiblePosts.length?<div className="mod-post-list">{visiblePosts.map(post=>{const count=reportCount(post.id);return <article className={`mod-post-row${post.moderation_hidden?' is-hidden':''}`} key={post.id}>
    <span className={`mod-kind ${post.kind==='event'?'event':''}`}>{post.kind==='event'?'Event':'Diskusi'}</span>
    <div className="mod-post-copy"><strong>{post.title||String(post.body||'').split('\n')[0]||'Tanpa judul'}</strong><small>{author(post)} · {timeAgo(post.created)} · <MessageSquare size={12}/> {commentCount(post.id)}{post.moderation_hidden&&<em> · Disembunyikan</em>}</small></div>
    <div className="mod-post-actions">{count>0&&<span className="mod-report-pill small"><Flag size={12}/> {count} laporan</span>}<button className="mod-link" onClick={()=>void openDetail(post)}>Lihat ↗</button>{post.moderation_hidden?<button className="mod-outline" disabled={busy} onClick={()=>void setHidden(post,false)}>Pulihkan</button>:<button className="mod-danger" disabled={busy} onClick={()=>void setHidden(post,true)}>Hapus</button>}</div>
   </article>;})}</div>
   :!posts.error&&<div className="admin-reference-empty">Tidak ada postingan yang sesuai.</div>}
  </>}
  <CommunityDetail moderation post={posts.records.find(p=>p.id===detail)} open={Boolean(detail)} onClose={()=>setDetail('')} user={pb.authStore.record} replies={replies.records.filter(r=>r.post===detail)} replyLoading={replies.isLoading} replyError={Boolean(replies.error)} createReply={replies.create} onRemove={()=>{const p=posts.records.find(item=>item.id===detail);if(p)void setHidden(p);setDetail('');}} token={fileToken} participation={participations.records.find(item=>item.post===detail)} participationLoading={participations.isLoading} participationError={Boolean(participations.error)} createParticipation={participations.create} removeParticipation={participations.remove}/>
 </div>;
}