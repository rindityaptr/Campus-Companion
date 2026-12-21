import { useState, type ReactNode } from 'react';
import { Flag } from 'lucide-react';
import type { RecordModel } from 'pocketbase';
import { pocketbaseClient as pb } from '@/lib/pocketbase-client';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { useFormSubmission } from '@/hooks/use-form-submission';

const reasons = ['Spam / promosi', 'Kata kasar / pelecehan', 'SARA / ujaran kebencian', 'Konten tidak pantas', 'Informasi palsu / hoaks', 'Lainnya'];

export function CommunityReport({ post, reply, user, children }: { post: RecordModel; reply?: RecordModel; user: RecordModel | null; children: ReactNode }) {
 const [open, setOpen] = useState(false);
 const [sent, setSent] = useState(false);
 const [submissionError, setSubmissionError] = useState('');
 const form = useFormSubmission({ submit: async (_values, data) => {
  setSubmissionError('');
  if (!user) throw new Error('Masuk diperlukan');
  const reason = String(data.get('reason') || '');
  const details = String(data.get('details') || '').trim();
  if (!reasons.includes(reason)) throw new Error('Pilih alasan laporan');
  data.set('reason', details ? `${reason}\nKeterangan tambahan: ${details}` : reason);
  data.delete('details');
  data.set('owner', user.id);
  data.set('post', post.id);
  if (reply) data.set('reply', reply.id);
  try {
   await pb.collection('post_reports').create(data);
  } catch (error) {
   const response = (error as { response?: { message?: unknown } } | null)?.response;
   setSubmissionError(typeof response?.message === 'string' ? response.message : 'Laporan belum berhasil dikirim. Coba lagi.');
   throw error;
  }
  setSent(true);
 }});
 return <><button className="community-report-button" onClick={() => { setSent(false); setSubmissionError(''); form.reset(); setOpen(true); }}>{children}</button><Dialog open={open} onOpenChange={setOpen}><DialogContent className="community-dialog community-report-dialog"><DialogTitle><Flag size={20} fill="#df2026" color="#10294e"/> Laporkan {reply ? 'komentar' : 'postingan'}</DialogTitle><DialogDescription>Kenapa konten ini tidak pantas? Laporanmu akan ditinjau admin, dan identitasmu tidak ditampilkan kepada penulis konten.</DialogDescription>{sent ? <><p className="success" role="status">Laporan berhasil dikirim kepada admin.</p><div className="community-modal-actions"><button className="community-primary" onClick={() => setOpen(false)}>Tutup</button></div></> : <form onSubmit={form.onSubmit}><input {...form.honeypotProps}/><fieldset className="report-reasons"><legend className="community-sr">Alasan laporan</legend>{reasons.map(reason => <label key={reason}><input type="radio" name="reason" value={reason} required/> <span>{reason}</span></label>)}</fieldset><label className="report-details" htmlFor="report-details">Keterangan tambahan <span>(opsional)</span></label><textarea id="report-details" name="details" maxLength={900} placeholder="Contoh: berisi link penipuan, atau menghina mahasiswa lain."/>{form.isError && <p className="error" role="alert">{submissionError || 'Laporan belum berhasil dikirim. Coba lagi.'}</p>}<div className="community-modal-actions"><button type="button" className="community-secondary report-cancel" onClick={() => setOpen(false)}>Batal</button><button className="community-primary report-submit" disabled={form.isSubmitting}>{form.isSubmitting ? 'Mengirim…' : 'Kirim laporan'}</button></div></form>}</DialogContent></Dialog></>;
}
