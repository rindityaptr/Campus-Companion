import { useState } from 'react';
import { Download, FileText, Upload } from 'lucide-react';
import type { RecordModel } from 'pocketbase';
import { pocketbaseClient as pb } from '@/lib/pocketbase-client';
import { useFormSubmission } from '@/hooks/use-form-submission';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';

const MAX_BYTES=10485760; // 10 MB, sama dengan batas di server
const TYPES:Record<string,string>={pdf:'application/pdf',jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png'};
const mb=(n:number)=>(n/1048576).toFixed(1).replace('.',',');
// Terima JPG, PNG, PDF. Jika HP tidak mengirim jenis berkas, tentukan dari ekstensinya.
function checkFile(f:File):File{
 const ext=(f.name.split('.').pop()||'').toLowerCase();
 const type=Object.values(TYPES).includes(f.type)?f.type:TYPES[ext];
 if(!type)throw new Error('Format harus JPG, PNG, atau PDF.');
 if(f.size>MAX_BYTES)throw new Error(`Ukuran berkas ${mb(f.size)} MB. Maksimal 10 MB.`);
 return type===f.type?f:new File([f],f.name,{type});
}
// Cadangan: hanya dipakai bila server/hosting menolak foto karena terlalu besar.
async function toJpeg(f:File):Promise<File>{
 const url=URL.createObjectURL(f);
 try{
  const img=await new Promise<HTMLImageElement>((ok,fail)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=()=>fail(new Error('decode'));i.src=url;});
  const scale=Math.min(1,2000/Math.max(img.naturalWidth,img.naturalHeight));
  const canvas=document.createElement('canvas');canvas.width=Math.round(img.naturalWidth*scale);canvas.height=Math.round(img.naturalHeight*scale);
  const ctx=canvas.getContext('2d');if(!ctx)throw new Error('canvas');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);
  const blob=await new Promise<Blob|null>(ok=>canvas.toBlob(ok,'image/jpeg',0.85));if(!blob)throw new Error('encode');
  return new File([blob],f.name.replace(/\.[^.]+$/,'')+'.jpg',{type:'image/jpeg'});
 }finally{URL.revokeObjectURL(url);}
}
function uploadMessage(err:unknown):string{
 const e=err as {status?:number;message?:string;response?:{message?:string;data?:Record<string,{message?:string}>}};
 if(e?.status===0)return 'Koneksi terputus saat mengunggah. Periksa internet Anda lalu coba lagi.';
 if(e?.status===413)return 'Server hosting menolak berkas karena terlalu besar. Hubungi admin untuk menaikkan batas upload.';
 const field=e?.response?.data?.file?.message||Object.values(e?.response?.data||{})[0]?.message;
 return field||e?.response?.message||e?.message||'Unggah gagal. Periksa format, ukuran berkas, dan koneksi Anda.';
}

export function RoadmapEvidenceDialog({requirement,evidence,user,onClose,onDownload,reload}:{requirement:RecordModel|undefined;evidence:RecordModel|undefined;user:RecordModel|null;onClose:()=>void;onDownload:()=>void;reload:()=>void}) {
 const [file,setFile]=useState<File|null>(null); const [fileError,setFileError]=useState('');
 const approvedLocked=user?.role==='mahasiswa'&&evidence?.status==='Disetujui';
 const lockedMessage='Bukti yang sudah disetujui tidak dapat diganti. Dosen PA harus mengubah status menjadi Ditolak sebelum Anda mengunggah ulang.';
 const form=useFormSubmission({submit:async(_values,data)=>{
  setFileError('');
  if(approvedLocked){setFileError(lockedMessage);throw new Error(lockedMessage);}
  if(!user||!file||!requirement){setFileError(!user?'Sesi login berakhir. Silakan keluar lalu masuk lagi.':'Pilih berkas bukti terlebih dahulu.');throw new Error('Berkas belum dipilih');}
  let upload:File;try{upload=checkFile(file);}catch(err){setFileError(err instanceof Error?err.message:'Format harus JPG, PNG, atau PDF.');throw err;}
  data.delete('company_website');data.set('owner',user.id);data.set('requirement',requirement.id);data.set('status','Menunggu Verifikasi');
  const send=async(f:File)=>{data.set('file',f);if(evidence)await pb.collection('evidence').update(evidence.id,data);else await pb.collection('evidence').create(data);};
  try{await send(upload);}
  catch(err){
   const status=(err as {status?:number})?.status;
   // Berkas asli (≤10 MB) ditolak hosting: coba sekali lagi dengan foto yang diperkecil.
   if(status===413&&upload.type!=='application/pdf'){try{await send(await toJpeg(upload));}catch(err2){setFileError(uploadMessage(err2));throw err2;}}
   else{setFileError(uploadMessage(err));throw err;}
  }
  setFile(null);reload();
 }});
 function close(){onClose();setFile(null);setFileError('');form.reset();}
 return <Dialog open={!!requirement} onOpenChange={open=>{if(!open)close();}}><DialogContent className="roadmap-modal"><DialogTitle>{requirement?.title}</DialogTitle><DialogDescription>{requirement?.description||'Unggah bukti untuk persyaratan ini.'} Progres ditandai selesai setelah disetujui Dosen PA.</DialogDescription><div><span className={`roadmap-status ${evidence?.status==='Disetujui'?'is-done':evidence?.status==='Ditolak'?'is-rejected':''}`}>{evidence?.status||'Belum'}</span> <small>Batas {requirement?.deadline||'—'}</small></div>{evidence?.note&&<p className={evidence.status==='Ditolak'?'roadmap-rejected':''}>Catatan PA: {evidence.note}</p>}{evidence?.file&&<div className="roadmap-current-file"><span><FileText size={15}/> {evidence.file}</span><button className="text-button" onClick={onDownload}><Download size={15}/> Unduh bukti</button></div>}
 <form onSubmit={form.onSubmit}><input {...form.honeypotProps}/><div className="upload-box"><b><FileText size={15}/> Bukti Persyaratan / Sertifikat</b><label className="drop-zone"><Upload size={23}/><strong>{file?file.name:'Klik untuk memilih file'}</strong><small>Format PDF, JPG, atau PNG (maks. 10 MB)</small><input type="file" disabled={approvedLocked} accept="application/pdf,image/jpeg,image/png,.pdf,.jpg,.jpeg,.png" onChange={e=>{setFile(e.target.files?.[0]||null);setFileError('');}} required/></label><button className="upload-submit" disabled={approvedLocked||!file||form.isSubmitting}>{form.isSubmitting?'Mengunggah…':evidence?'Ganti Bukti':'Unggah Bukti'}</button>{approvedLocked&&<p role="status">{lockedMessage}</p>}{form.isSuccess&&<p className="success" role="status">Bukti tersimpan dan menunggu verifikasi Dosen PA.</p>}{(form.isError||fileError)&&<p className="error" role="alert">{fileError||'Unggah gagal. Periksa format, ukuran berkas, dan koneksi Anda.'}</p>}</div></form><button className="modal-done" onClick={close}>Tutup</button></DialogContent></Dialog>;
}