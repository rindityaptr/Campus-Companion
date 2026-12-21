import { useState, type FormEvent } from 'react';
import { CornerUpLeft, Flag, Pencil, Trash2 } from 'lucide-react';
import type { RecordModel } from 'pocketbase';
import { useFormSubmission } from '@/hooks/use-form-submission';
import { TimeAgo } from '@/components/campus/time-ago';
import { CommunityAvatar } from '@/components/campus/community-post-card';
import { CommunityReport } from '@/components/campus/community-report';
import { useConfirm } from '@/components/campus/confirm-dialog';

type Props = { post: RecordModel; user: RecordModel | null; replies: RecordModel[]; loading: boolean; error: boolean; createReply: (data: FormData) => Promise<RecordModel>; updateReply?: (id: string, data: Record<string, unknown>) => Promise<RecordModel>; removeReply?: (id: string) => Promise<void>; moderation: boolean };

export function CommunityComments({ post, user, replies, loading, error, createReply, updateReply, removeReply, moderation }: Props) {
 const confirm = useConfirm();
 const [draft, setDraft] = useState('');
 const [replyTarget, setReplyTarget] = useState('');
 const [replyDraft, setReplyDraft] = useState('');
 const [replyBusy, setReplyBusy] = useState(false);
 const [replyError, setReplyError] = useState('');
 const [editing, setEditing] = useState('');
 const [editBody, setEditBody] = useState('');
 const [commentError, setCommentError] = useState('');
 const [commentBusy, setCommentBusy] = useState(false);
 const form = useFormSubmission({ submit: async (_values, data) => {
  if (!user || !draft.trim()) throw new Error('Komentar wajib diisi');
  data.set('body', draft.trim()); data.set('owner', user.id); data.set('post', post.id);
  await createReply(data); setDraft('');
 }});
 async function sendReply(event: FormEvent<HTMLFormElement>) {
  event.preventDefault();
  if (!user || !replyTarget || !replyDraft.trim() || replyBusy) return;
  setReplyBusy(true); setReplyError('');
  const data = new FormData();
  data.set('body', replyDraft.trim()); data.set('owner', user.id); data.set('post', post.id); data.set('parent_reply', replyTarget);
  try { await createReply(data); setReplyDraft(''); setReplyTarget(''); }
  catch { setReplyError('Balasan belum berhasil dikirim. Coba lagi.'); }
  finally { setReplyBusy(false); }
 }
 async function saveEdit(id: string) {
  if (!updateReply || !editBody.trim() || commentBusy) return;
  setCommentBusy(true); setCommentError('');
  try { await updateReply(id, { body: editBody.trim() }); setEditing(''); }
  catch { setCommentError('Komentar belum dapat diperbarui. Coba lagi.'); }
  finally { setCommentBusy(false); }
 }
 async function deleteComment(id: string) {
  if (!removeReply || commentBusy) return;
  if (!(await confirm({ title: 'Hapus komentar ini?', description: 'Komentar ini akan dihapus secara permanen.', confirmLabel: 'Ya, Hapus' }))) return;
  setCommentBusy(true); setCommentError('');
  try { await removeReply(id); if (replyTarget === id) { setReplyTarget(''); setReplyDraft(''); } }
  catch { setCommentError('Komentar belum dapat dihapus. Coba lagi.'); }
  finally { setCommentBusy(false); }
 }
 const byId = new Map(replies.map(reply => [reply.id, reply]));
 // Display all descendants under their original top-level comment while preserving the direct recipient.
 const rootOf = (reply: RecordModel) => {
  let current = reply; const seen = new Set([current.id]);
  while (current.parent_reply && byId.has(String(current.parent_reply)) && !seen.has(String(current.parent_reply))) {
   current = byId.get(String(current.parent_reply))!; seen.add(current.id);
  }
  return current.id;
 };
 const roots = replies.filter(r => rootOf(r) === r.id);
 function commentRow(r: RecordModel, nested: boolean) {
  const recipient = r.parent_reply ? byId.get(String(r.parent_reply)) : undefined;
  return <div className={nested ? 'community-thread-row nested' : 'community-thread-row'} key={r.id}>
   <div className="community-comment"><CommunityAvatar record={r}/><div className="community-comment-content">
    <div className="community-comment-meta"><b>{r.author_name || 'Pengguna'}</b>{nested && recipient && <span className="community-reply-recipient">▸ {recipient.author_name || 'Pengguna'}</span>}<small>{r.created ? <TimeAgo value={r.created}/> : ''}</small></div>
    {editing === r.id ? <div className="community-comment-edit"><textarea value={editBody} onChange={e => setEditBody(e.target.value)} maxLength={3000} aria-label="Edit komentar"/><div><button type="button" className="community-secondary" onClick={() => setEditing('')}>Batal</button><button type="button" className="community-primary" disabled={commentBusy || !editBody.trim()} onClick={() => void saveEdit(r.id)}>Simpan</button></div></div> : <p>{r.body}</p>}
    {!moderation && editing !== r.id && <div className="community-comment-actions"><button type="button" disabled={replyBusy} onClick={() => { setReplyTarget(r.id); setReplyDraft(''); setReplyError(''); }}><CornerUpLeft size={13}/> Balas</button>{r.owner !== user?.id && <CommunityReport post={post} reply={r} user={user}><Flag size={13}/> Laporkan</CommunityReport>}{r.owner === user?.id && updateReply && <button type="button" onClick={() => { setEditing(r.id); setEditBody(String(r.edit_body ?? r.body ?? '')); }}><Pencil size={13}/> Edit</button>}{(r.owner === user?.id || user?.role === 'admin') && removeReply && <button type="button" disabled={commentBusy} onClick={() => void deleteComment(r.id)}><Trash2 size={13}/> Hapus</button>}</div>}
   </div></div>
   {!moderation && replyTarget === r.id && <form className="community-reply-form" onSubmit={sendReply}>
    <div className="community-reply-heading"><span>Membalas <b>{r.author_name || 'Pengguna'}</b></span><button type="button" disabled={replyBusy} onClick={() => { setReplyTarget(''); setReplyDraft(''); setReplyError(''); }}>Batal</button></div>
    <label className="community-sr" htmlFor={`reply-${r.id}`}>Tulis balasan untuk {r.author_name || 'Pengguna'}</label><textarea autoFocus id={`reply-${r.id}`} value={replyDraft} onChange={e => setReplyDraft(e.target.value)} required maxLength={3000} placeholder="Tulis balasan..."/>
    {replyError && <p className="error" role="alert">{replyError}</p>}<div className="community-reply-submit"><button className="community-primary" disabled={replyBusy || !replyDraft.trim()}>{replyBusy ? 'Mengirim…' : 'Kirim Balasan'}</button></div>
   </form>}
  </div>;
 }
 return <section className="community-comments"><h3>{error ? 'Komentar tidak tersedia' : loading ? 'Memuat komentar…' : `Komentar (${replies.length})`}</h3>
  {!moderation && <form className="community-comment-form" onSubmit={form.onSubmit}><input {...form.honeypotProps}/><label className="community-sr" htmlFor="community-reply">Tulis komentar</label><textarea id="community-reply" name="body" value={draft} onChange={e => setDraft(e.target.value)} required maxLength={3000} placeholder="Tulis komentarmu..."/><div><button className="community-primary" disabled={form.isSubmitting || !draft.trim()}>{form.isSubmitting ? 'Mengirim…' : 'Kirim Komentar'}</button></div>{form.isError && <p className="error" role="alert">Komentar belum berhasil dikirim. Coba lagi.</p>}</form>}
  {commentError && <p className="error" role="alert">{commentError}</p>}
  {!replies.length && !loading && !error && <p>Belum ada komentar. Mulai percakapan!</p>}
  {roots.map(root => { const children = replies.filter(r => r.id !== root.id && rootOf(r) === root.id); return <div className="community-thread" key={root.id}>{commentRow(root, false)}{children.length > 0 && <div className="community-thread-children">{children.map(child => commentRow(child, true))}</div>}</div>; })}
 </section>;
}
