import { useEffect, useRef, useState } from 'react';
import { ImagePlus, X } from 'lucide-react';
import type { RecordModel } from 'pocketbase';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { useFormSubmission } from '@/hooks/use-form-submission';

export function CommunityComposer({open,onOpenChange,user,onCreate}:{open:boolean;onOpenChange:(open:boolean)=>void;user:RecordModel|null;onCreate:(data:FormData)=>Promise<RecordModel>}) {
 const [kind,setKind]=useState<'diskusi'|'event'>('diskusi'); const [filename,setFilename]=useState(''); const [fileError,setFileError]=useState('');
 // Pratinjau gambar yang dipilih (seperti di screenshot), plus tombol "Hapus gambar".
 const fileInput=useRef<HTMLInputElement>(null);
 const [preview,setPreview]=useState('');
 useEffect(()=>()=>{if(preview)URL.revokeObjectURL(preview);},[preview]);
 function pickImage(file:File|undefined){
  setFileError('');
  if(!file){setFilename('');setPreview('');return;}
  if(!['image/jpeg','image/png','image/gif','image/webp'].includes(file.type)){setFileError('Gunakan gambar PNG, JPG, GIF, atau WEBP.');clearImage(false);return;}
  if(file.size>5242880){setFileError('Ukuran gambar maksimal 5 MB.');clearImage(false);return;}
  setFilename(file.name);setPreview(URL.createObjectURL(file));
 }
 function clearImage(resetError=true){if(fileInput.current)fileInput.current.value='';setFilename('');setPreview('');if(resetError)setFileError('');}
 const form=useFormSubmission({submit:async(_values,data)=>{
  if(!user) throw new Error('Masuk diperlukan');
  const image=data.get('image');
  if(image instanceof File && image.size>5242880) {setFileError('Ukuran gambar maksimal 5 MB.');throw new Error('Gambar terlalu besar');}
  if(image instanceof File && image.name && !['image/jpeg','image/png','image/gif','image/webp'].includes(image.type)) {setFileError('Gunakan gambar PNG, JPG, GIF, atau WEBP.');throw new Error('Format gambar tidak didukung');}
  if(image instanceof File && !image.name) data.delete('image');
  if(kind==='diskusi')data.delete('title'); // diskusi tidak memakai judul
  data.set('kind',kind);data.set('owner',user.id);
  await onCreate(data); onOpenChange(false);clearImage();
 }});
 function changeOpen(next:boolean){onOpenChange(next);if(!next){clearImage();form.reset();}}
 return <Dialog open={open} onOpenChange={changeOpen}><DialogContent className="community-dialog community-composer"><DialogTitle>Buat Postingan</DialogTitle><DialogDescription className="community-sr">Bagikan diskusi atau event dengan komunitas.</DialogDescription><form onSubmit={form.onSubmit}><input {...form.honeypotProps}/><div className="community-type" role="radiogroup" aria-label="Jenis postingan"><label className={kind==='diskusi'?'selected':''}><input type="radio" name="post_kind" checked={kind==='diskusi'} onChange={()=>setKind('diskusi')}/>Diskusi</label><label className={kind==='event'?'selected':''}><input type="radio" name="post_kind" checked={kind==='event'} onChange={()=>setKind('event')}/>Event</label></div>
 {kind==='event'&&<label>Judul Event<input name="title" required maxLength={200} placeholder="Contoh: Webinar Karier di Industri Teknologi"/></label>}
 <label>Isi<textarea name="body" required maxLength={5000} placeholder={kind==='event'?'Tulis deskripsi event...':'Apa yang ingin kamu diskusikan?'}/></label>
 <div className="community-image-label community-image-field"><span>Gambar <small>(opsional, maks. 5 MB)</small></span>
  <input ref={fileInput} className="community-file-hidden" type="file" name="image" accept="image/png,image/jpeg,image/gif,image/webp" tabIndex={-1} aria-hidden="true" onChange={e=>pickImage(e.target.files?.[0])}/>
  {preview
   ?<div className="community-image-preview"><img src={preview} alt={filename?`Pratinjau ${filename}`:'Pratinjau gambar'} onClick={()=>fileInput.current?.click()} title="Klik untuk mengganti gambar"/><button type="button" className="community-image-remove" onClick={()=>clearImage()}><X size={14}/> Hapus gambar</button></div>
   :<button type="button" className="community-drop" onClick={()=>fileInput.current?.click()}><ImagePlus size={24}/><b>Klik untuk memilih gambar</b><small>PNG, JPG, GIF, atau WEBP</small></button>}
 </div>
 {kind==='event'&&<><div className="community-fields"><label>Tanggal Event<input name="event_date" type="date" required/></label><label>Waktu<input name="event_time" required maxLength={100} placeholder="10.00 - 12.00 WIB"/></label></div><label>Lokasi<input name="event_location" required maxLength={200} placeholder="Online (Zoom) / Aula Kampus"/></label><label>Link Form Pendaftaran <small>(opsional)</small><input name="event_link" type="url" maxLength={500} placeholder="https://forms.gle/... atau https://bit.ly/..."/></label></>}
 {(fileError||form.isError)&&<p className="error" role="alert">{fileError||'Postingan gagal dibuat. Periksa isian dan koneksi Anda.'}</p>}
 <div className="community-modal-actions"><button type="button" className="community-secondary" onClick={()=>changeOpen(false)}>Batal</button><button className="community-primary" disabled={form.isSubmitting}>{form.isSubmitting?'Mengirim…':'Posting'}</button></div></form></DialogContent></Dialog>;
}