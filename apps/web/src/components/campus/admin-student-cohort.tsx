import { useState, type FormEvent } from 'react';
import type { RecordModel } from 'pocketbase';
import { pocketbaseClient as pb } from '@/lib/pocketbase-client';
import { isValidAngkatan, angkatanValidationMessage } from '@/lib/student-academic-validation';

export function AdminStudentCohort({student,onSaved}:{student:RecordModel;onSaved:()=>void}) {
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState('');
 const [error,setError]=useState(false);
 async function save(event:FormEvent<HTMLFormElement>) {
  event.preventDefault();
  if(busy)return;
  const cohort=String(new FormData(event.currentTarget).get('angkatan')||'');
  setMessage('');
  if(!isValidAngkatan(cohort)){setError(true);setMessage(angkatanValidationMessage());return;}
  setBusy(true);
  try{
   await pb.collection('users').update(student.id,{angkatan:cohort});
   setError(false);setMessage('Angkatan mahasiswa berhasil diperbarui.');onSaved();
  }catch(err){
   const detail=err as {response?:{message?:string;data?:Record<string,unknown>}};
   setError(true);setMessage(detail.response?.message && !Object.keys(detail.response.data||{}).length?detail.response.message:'Angkatan mahasiswa gagal diperbarui. Silakan coba lagi.');
  }finally{setBusy(false);}
 }
 return <form onSubmit={save} key={`${student.id}:${student.angkatan||''}`}><label htmlFor="admin-student-cohort">Ubah angkatan<input id="admin-student-cohort" name="angkatan" defaultValue={student.angkatan||''} required inputMode="numeric" maxLength={4} pattern="[0-9]{4}" title="Angkatan harus tepat 4 angka, dari 2000 sampai tahun depan." placeholder="Contoh: 2023" disabled={busy}/></label><button className="button primary" disabled={busy}>{busy?'Menyimpan…':'Simpan angkatan'}</button>{message&&<p className={error?'error':'success'} role={error?'alert':'status'}>{message}</p>}</form>;
}
