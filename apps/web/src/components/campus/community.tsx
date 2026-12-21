import { useEffect, useState } from 'react';
import { CalendarDays, Plus } from 'lucide-react';
import type { RecordModel } from 'pocketbase';
import { pocketbaseClient as pb } from '@/lib/pocketbase-client';
import { usePocketbaseRecords } from '@/hooks/use-pocketbase-records';
import { useListFilter } from '@/hooks/use-list-filter';
import { CommunityPostCard } from '@/components/campus/community-post-card';
import { CommunityComposer } from '@/components/campus/community-composer';
import { CommunityDetail } from '@/components/campus/community-detail';
import { CommunityAdminReports } from '@/components/campus/community-admin-reports';
import { useConfirm } from '@/components/campus/confirm-dialog';
import { CommunitySearch } from '@/components/campus/community-search';
import { useSearchParams } from 'react-router';
import { formatDate } from '@/lib/intl-format';
import '@/components/campus/community.css';
import '@/components/campus/community-detail-extra.css';

const kindOf = (post: RecordModel) => post.kind === 'event' ? 'event' : 'diskusi';
const searchOf = (post: RecordModel) => `${post.title || ''} ${post.body || ''} ${post.author_name || ''} ${post.event_location || ''}`;
function isMyDiscussion(
  post: RecordModel,
  replies: RecordModel[],
  userId: string
) {
  const postReplies = replies.filter(
    reply => reply.post === post.id
  );

  // Postingan orang lain yang pernah saya komentari.
  const ICommented = post.owner !== userId &&
    postReplies.some(reply => reply.owner === userId);

  // Postingan saya yang dikomentari orang lain.
  const othersCommented = post.owner === userId &&
    postReplies.some(reply => reply.owner !== userId);

  return ICommented || othersCommented;
}

export function Community({ user }: { user: RecordModel | null }) {
 const confirm = useConfirm();
 const posts = usePocketbaseRecords('posts', { sort: '-created', enabled: !!user, realtime: true });
 const replies = usePocketbaseRecords('replies', { sort: 'created', enabled: !!user, realtime: true });
 const participations = usePocketbaseRecords('event_participations', {enabled:!!user, realtime:true});
 const filter = useListFilter({ items: posts.records, searchText: searchOf, categoryOf: kindOf });
 const visiblePosts = filter.category === 'diskusi' ? filter.results.filter(post => isMyDiscussion(post, replies.records, user?.id || '')) : filter.results;
 const [params, setParams] = useSearchParams();
 const globalQuery = params.get('q') || '';
 useEffect(() => { if (globalQuery) filter.setQuery(globalQuery); }, [globalQuery, filter.setQuery]);
 const [compose, setCompose] = useState(false);
 const [active, setActive] = useState('');
 const requestedPost=params.get('post');
 useEffect(()=>{if(requestedPost&&posts.records.some(p=>p.id===requestedPost))setActive(requestedPost);},[requestedPost,posts.records]);
 function closeDetail(){setActive('');if(requestedPost){const next=new URLSearchParams(params);next.delete('post');setParams(next,{replace:true});}}
 function openDetail(id:string){if(requestedPost&&requestedPost!==id){const next=new URLSearchParams(params);next.set('post',id);setParams(next,{replace:true});}setActive(id);}
 const [error, setError] = useState('');
 const [today, setToday] = useState('');
 const [clock, setClock] = useState('');
 const [fileToken, setFileToken] = useState('');
 const [fileError, setFileError] = useState(false);
 useEffect(() => {
  const update = () => { const now=new Date(); setToday(new Intl.DateTimeFormat('en-CA', { timeZone:'Asia/Jakarta', year:'numeric', month:'2-digit', day:'2-digit' }).format(now)); setClock(new Intl.DateTimeFormat('en-GB', { timeZone:'Asia/Jakarta', hour:'2-digit', minute:'2-digit', hourCycle:'h23' }).format(now)); };
  update(); const timer = window.setInterval(update, 60000); return () => window.clearInterval(timer);
 }, []);
 useEffect(() => {
  if (!user) return;
  let mounted = true;
  const refresh = () => { void pb.files.getToken().then(token => { if (mounted) { setFileToken(token); setFileError(false); } }).catch(() => { if (mounted) { setFileToken(''); setFileError(true); } }); };
  refresh(); const timer = window.setInterval(refresh, 90000);
  return () => { mounted = false; window.clearInterval(timer); };
 }, [user]);
 const selected = posts.records.find(p => p.id === active);
 const upcoming = today ? posts.records.filter(p => { if(kindOf(p)!=='event'||!p.event_date)return false; const date=String(p.event_date).slice(0,10); if(date!==today)return date>today; const times=String(p.event_time||'').match(/\b(?:[01]?\d|2[0-3])[.:][0-5]\d\b/g); if(!times?.length)return true; const parts=times[times.length-1].split(/[.:]/); return `${parts[0].padStart(2,'0')}:${parts[1]}`>=clock; }).sort((a,b) => String(a.event_date).localeCompare(String(b.event_date)) || String(a.event_time).localeCompare(String(b.event_time))) : [];
 async function remove(id: string) {
  if (!(await confirm({ title: 'Hapus postingan ini?', description: 'Postingan beserta seluruh komentarnya akan dihapus secara permanen dan tidak dapat dikembalikan.', confirmLabel: 'Ya, Hapus' }))) return;
  setError('');
  try { await posts.remove(id); if (active === id) closeDetail(); }
  catch (err) { const pbError = err as { response?: { message?: string } }; setError(pbError.response?.message || 'Postingan tidak dapat dihapus. Periksa koneksi lalu coba lagi.'); }
 }
 if (selected) return <>{error&&<p className="error" role="alert">{error}</p>}<CommunityDetail post={selected} open onClose={closeDetail} user={user} replies={replies.records.filter(r=>r.post===active)} replyLoading={replies.isLoading && !replies.records.length} replyError={!!replies.error} createReply={replies.create} updateReply={replies.update} removeReply={replies.remove} onRemove={()=>void remove(active)} token={fileToken} participation={participations.records.find(item=>item.post===active)} participationLoading={participations.isLoading} participationError={Boolean(participations.error)} createParticipation={participations.create} removeParticipation={participations.remove}/></>;
 return <div className="community-view"> 
  <div className="community-heading"><div><h1>Community</h1><p>Bergabung dengan komunitas untuk berbagi, belajar, dan tumbuh bersama.</p></div><div className="community-actions"><CommunitySearch query={filter.query} onQuery={filter.setQuery} onOpen={openDetail}/><button className="community-primary" onClick={()=>setCompose(true)}><Plus size={16}/> Buat Postingan</button></div></div>
  <div className="community-tabs" role="group" aria-label="Filter postingan"> {[ {key: null, label: 'Semua'}, {key: 'diskusi', label: 'Diskusi Saya'} ].map(t => (<button key={t.label} className={filter.category === t.key ? 'selected' : ''} aria-pressed={filter.category === t.key} onClick={() => filter.setCategory(t.key)}> {t.label}</button>))}</div>
  {error&&<p className="error" role="alert">{error}</p>}
  {Boolean(posts.error||replies.error)&&<p className="error" role="alert">Data community tidak dapat dimuat. Periksa koneksi dan coba lagi.</p>}
  {fileError&&<p className="error" role="alert">Gambar postingan belum dapat dimuat. Periksa koneksi Anda.</p>}
  <div className="community-grid"><section aria-label="Daftar postingan">
     {posts.isLoading && !posts.records.length ? <div className="community-empty">Memuat postingan…</div> : !visiblePosts.length ? <div className="community-empty">{filter.category === 'diskusi' && !filter.query.trim() ? 'Belum ada diskusi yang Anda ikuti. Diskusi muncul di sini setelah Anda berkomentar, atau setelah postingan Anda dikomentari orang lain.' : filter.isFiltered ? 'Tidak ada postingan yang cocok dengan pencarian.' : 'Belum ada postingan. Mulai percakapan bersama komunitas.'}</div> : visiblePosts.map(post=><CommunityPostCard key={post.id} post={post} user={user} comments={replies.records.filter(r=>r.post===post.id).length} commentsLoading={replies.isLoading && !replies.records.length} commentsError={!!replies.error} token={fileToken} onOpen={()=>openDetail(post.id)} onRemove={()=>void remove(post.id)}/>)}
  </section><aside className="community-upcoming"><h2>Event Mendatang</h2>{upcoming.length?upcoming.map(event=><button key={event.id} className="upcoming-event" onClick={()=>openDetail(event.id)}><span><CalendarDays size={16}/></span><span><b>{event.title}</b><small>{formatDate(`${String(event.event_date).slice(0,10)}T00:00:00Z`,{locale:'id-ID',dateStyle:'medium'})} · {event.event_time}</small><small>{event.event_location}</small></span></button>):<p>{posts.isLoading || !today ? 'Memuat event…' : 'Belum ada event mendatang.'}</p>}</aside></div>
  <CommunityAdminReports enabled={user?.role==='admin'} onOpenPost={openDetail}/>
  <CommunityComposer open={compose} onOpenChange={setCompose} user={user} onCreate={posts.create}/>
 </div>;
}
