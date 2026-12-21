import { useState, type FormEvent } from 'react';
import type { RecordModel } from 'pocketbase';
import { pocketbaseClient as pb } from '@/lib/pocketbase-client';
import { persistSession } from '@/lib/remember-session';
import { PROGRAM_STUDI } from '@/lib/program-studi';
import { isValidAngkatan, angkatanValidationMessage } from '@/lib/student-academic-validation';

export function ProfileEdit({user}:{user:RecordModel}) {
 const [busy,setBusy]=useState(false); const [message,setMessage]=useState(''); const [error,setError]=useState(false);
 const cohortLocked = user.role === 'mahasiswa' && Boolean(user.angkatan);
 const knownProgram = PROGRAM_STUDI.some(program => program === user.program_studi);
 async function save(event:FormEvent<HTMLFormElement>){
  event.preventDefault();
  if(busy)return;
  const data=new FormData(event.currentTarget);
  const name=String(data.get('name')||'').trim();
  const program=String(data.get('program_studi') ?? user.program_studi ?? '');
  const cohort=String(data.get('angkatan')||'');
  if(!name){setError(true);setMessage('Nama wajib diisi.');return;}
  if(user.role!=='dosen' && program!==String(user.program_studi||'') && !PROGRAM_STUDI.some(item=>item===program)){
   setError(true);setMessage('Pilih program studi dari daftar yang tersedia.');return;
  }
  if(user.role==='mahasiswa' && !cohortLocked && cohort && !isValidAngkatan(cohort)){
   setError(true);setMessage(angkatanValidationMessage());return;
  }
  setBusy(true);setMessage('');
  try{
   await pb.collection('users').update(user.id,{
    name,bio:String(data.get('bio')||'').trim(),
    ...(user.role==='dosen'?{bidang_keahlian:String(data.get('bidang_keahlian')||'').trim()}:program!==String(user.program_studi||'')?{program_studi:program}:{}),
    ...(user.role==='mahasiswa' && !cohortLocked && cohort?{angkatan:cohort}:{}),
   });
   await pb.collection('users').authRefresh();
   if(localStorage.getItem('cc_session_only')==='1')persistSession(false);
   setError(false);setMessage('Profil berhasil diperbarui.');
  }catch(err){
   const detail=err as {response?:{message?:string;data?:Record<string,unknown>}};
   setError(true);setMessage(detail.response?.message && !Object.keys(detail.response.data||{}).length?detail.response.message:'Profil belum dapat disimpan. Periksa isian dan coba lagi.');
  }finally{setBusy(false);}
 }
 return <section className="profile-panel profile-form-panel"><h2>Edit Profil</h2><p>Perbarui informasi yang ingin ditampilkan di profil dan Community.</p><form onSubmit={save} key={user.id}><div className="profile-form-grid"><label>Nama lengkap<input name="name" defaultValue={user.name || ''} maxLength={255} required /></label>{user.role === 'dosen' ? <label>Bidang Keahlian<input name="bidang_keahlian" defaultValue={user.bidang_keahlian || ''} maxLength={255} placeholder="Tambahkan bidang keahlian" /></label> : <label>Program studi<select name="program_studi" defaultValue={user.program_studi || ''}><option value="" disabled>Pilih program studi</option>{!knownProgram && user.program_studi && <option value={user.program_studi} disabled>{user.program_studi} (data saat ini)</option>}{PROGRAM_STUDI.map(program=><option key={program} value={program}>{program}</option>)}</select></label>}{user.role === 'mahasiswa' && <label>Angkatan<input name="angkatan" defaultValue={user.angkatan || ''} readOnly={cohortLocked} inputMode="numeric" maxLength={4} pattern={cohortLocked?undefined:'[0-9]{4}'} title={cohortLocked?'Angkatan hanya dapat diubah oleh admin.':'Angkatan harus tepat 4 angka, dari 2000 sampai tahun depan.'} placeholder="Contoh: 2023" />{cohortLocked && <small>Angkatan hanya dapat diubah oleh admin.</small>}</label>}<label>Email kampus<input value={user.email || ''} readOnly /></label>{user.role === 'mahasiswa' && <label>NIM<input value={user.nim || 'Belum diisi'} readOnly /></label>}{user.role === 'dosen' && <label>NIDN<input value={user.nidn || 'Belum diisi'} readOnly /></label>}</div><label>Bio<textarea name="bio" maxLength={1000} defaultValue={user.bio || ''} placeholder="Ceritakan sedikit tentang dirimu..." /></label> <p className="profile-form-hint">Identitas akun, peran, dan status verifikasi dikelola sesuai kewenangan.</p><button className="profile-primary" disabled={busy}>{busy?'Menyimpan…':'Simpan perubahan'}</button>{message&&<p className={error?'error':'success'} role="status">{message}</p>}</form></section>;
}
