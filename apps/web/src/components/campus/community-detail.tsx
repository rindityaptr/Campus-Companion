import { useState } from 'react';
import { CalendarDays, Flag, MapPin, Trash2 } from 'lucide-react';
import type { RecordModel } from 'pocketbase';
import { pocketbaseClient as pb } from '@/lib/pocketbase-client';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { formatDate } from '@/lib/intl-format';
import { TimeAgo } from '@/components/campus/time-ago';
import { CommunityAvatar, getEventStatus } from '@/components/campus/community-post-card';
import { CommunityReport } from '@/components/campus/community-report';
import { CommunityComments } from '@/components/campus/community-comments';

type Props = {post:RecordModel|undefined;open:boolean;onClose:()=>void;user:RecordModel|null;replies:RecordModel[];replyLoading:boolean;replyError:boolean;createReply:(data:FormData)=>Promise<RecordModel>;updateReply?:(id:string,data:Record<string,unknown>)=>Promise<RecordModel>;removeReply?:(id:string)=>Promise<void>;onRemove:()=>void;token:string;participation:RecordModel|undefined;participationLoading:boolean;participationError:boolean;createParticipation:(data:Record<string,unknown>)=>Promise<RecordModel>;removeParticipation:(id:string)=>Promise<void>;moderation?:boolean};

export function CommunityDetail(props: Props) {
 if (!props.post || !props.open) return null;
 if (props.moderation) return <Dialog open={props.open} onOpenChange={next=>{if(!next)props.onClose();}}><DialogContent className="community-dialog community-detail"><DialogTitle>Detail {props.post.kind === 'event' ? 'Event' : 'Diskusi'}</DialogTitle><DialogDescription className="community-sr">Isi postingan dan komentar komunitas.</DialogDescription><DetailContent {...props} post={props.post}/></DialogContent></Dialog>;
 return <div className="community-view community-detail-page"><button className="community-back" onClick={props.onClose}>← Kembali ke Community</button><DetailContent key={props.post.id} {...props} post={props.post}/></div>;
}

/** Link form pendaftaran: kolom event_link, atau link pertama yang ditulis di caption. */
function registrationLink(post: RecordModel): string {
 const own = String(post.event_link || '').trim();
 if (/^https?:\/\//i.test(own)) return own;
 const found = String(post.body || '').match(/https?:\/\/[^\s<>"]+/i);
 return found ? found[0].replace(/[).,!?;:'"]+$/, '') : '';
}
function DetailContent({post,user,replies,replyLoading,replyError,createReply,updateReply,removeReply,onRemove,token,participation,participationLoading,participationError,createParticipation,removeParticipation,moderation=false}: Props & {post:RecordModel}) {
 const [joinBusy,setJoinBusy]=useState(false); const [joinError,setJoinError]=useState('');
 const formLink = registrationLink(post);
 const eventStatus = post.kind === 'event' ? getEventStatus(post) : null;
 const eventFinished = eventStatus?.className === 'event-status-finished';
 // Buka form di tab baru (harus langsung saat diklik agar tidak diblokir browser), lalu catat sebagai pendaftar.
 function joinWithForm(){if(!formLink||eventFinished)return;window.open(formLink,'_blank','noopener,noreferrer');if(!participation)void toggleParticipation();}
 async function toggleParticipation(){
  if(joinBusy||!user||eventFinished)return;setJoinBusy(true);setJoinError('');try{if(participation)await removeParticipation(participation.id);else await createParticipation({owner:user.id,post:post.id});}catch{setJoinError('Status event belum dapat diperbarui. Coba lagi.');}finally{setJoinBusy(false);}}
 const image=post.image&&token?pb.files.getURL(post,post.image,{token}):'';
  return <><article className="community-detail-post"><div className="community-author"><CommunityAvatar record={post} /><div><b>{post.author_name || 'Pengguna'}</b><small><TimeAgo value={post.created} /> · {post.kind==='event'?'Event':'Postingan'}</small></div>{!moderation&&<CommunityReport post={post} user={user}><Flag size={13}/> Laporkan</CommunityReport>}{!moderation&&(post.owner===user?.id||user?.role==='admin')&&<button className="community-delete" aria-label="Hapus postingan" onClick={onRemove}><Trash2 size={15}/></button>}</div>{post.title&&<h3>{post.title}</h3>}<p className="community-detail-body">{post.body}</p>{post.kind==='event'&&<div className="event-meta"><span><CalendarDays size={15}/> {post.event_date?formatDate(`${String(post.event_date).slice(0,10)}T00:00:00Z`,{locale:'id-ID',dateStyle:'medium'}):'—'} · {post.event_time}</span><span><MapPin size={15}/> {post.event_location}</span></div>}{post.kind==='event'&&!moderation&&<div className="community-participation">{eventFinished?<span className="event-status event-status-finished">Event telah selesai</span>:participationError?<p className="error" role="alert">Status event belum dapat dimuat.</p>:(formLink?<><button type="button" className="community-primary" disabled={joinBusy||participationLoading} onClick={joinWithForm}>{joinBusy||participationLoading?'Memuat…':participation?'Buka form pendaftaran':'Ikuti event'}</button>{participation&&<button type="button" className="community-secondary" disabled={joinBusy} onClick={()=>void toggleParticipation()}>Batalkan keikutsertaan</button>}</>:<button type="button" className={participation?'community-secondary':'community-primary'} disabled={joinBusy||participationLoading} onClick={()=>void toggleParticipation()}>{joinBusy||participationLoading?'Memuat…':participation?'Batalkan keikutsertaan':'Ikuti event'}</button>)}{joinError&&<p className="error" role="alert">{joinError}</p>}</div>}{image&&<img className="community-detail-image" src={image} alt="Gambar postingan"/>}</article><CommunityComments post={post} user={user} replies={replies} loading={replyLoading} error={replyError} createReply={createReply} updateReply={updateReply} removeReply={removeReply} moderation={moderation}/></>;
}
