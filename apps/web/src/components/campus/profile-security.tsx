import { useState, type FormEvent } from 'react';
import PocketBase, { BaseAuthStore, type RecordModel } from 'pocketbase';
import { pocketbaseClient as pb } from '@/lib/pocketbase-client';
import { persistSession } from '@/lib/remember-session';

export function ProfileSecurity({user}:{user:RecordModel}) {
 const [busy,setBusy]=useState(false); const [message,setMessage]=useState(''); const [error,setError]=useState(false);
 async function save(event:FormEvent<HTMLFormElement>){
  event.preventDefault();const form=event.currentTarget;const data=new FormData(form);const oldPassword=String(data.get('oldPassword')||'');const password=String(data.get('password')||'');const passwordConfirm=String(data.get('passwordConfirm')||'');
  if(busy)return;
  if(password!==passwordConfirm){setError(true);setMessage('Konfirmasi kata sandi baru tidak cocok.');return;}
  if(password.length<8||!/[a-zA-Z]/.test(password)||!/[0-9]/.test(password)){setError(true);setMessage('Kata sandi baru minimal 8 karakter dengan setidaknya satu huruf dan satu angka.');return;}
  setBusy(true);setMessage('');let updated=false;try{
   await pb.collection('users').update(user.id,{oldPassword,password,passwordConfirm});updated=true;form.reset();
   const freshClient=new PocketBase(pb.baseURL,new BaseAuthStore());
   const refreshed=await freshClient.collection('users').authWithPassword(user.email,password);
   pb.authStore.save(refreshed.token,refreshed.record);
   if(localStorage.getItem('cc_session_only')==='1')persistSession(false);
   setError(false);setMessage('Kata sandi berhasil diperbarui.');
  }catch{setError(true);setMessage(updated?'Kata sandi berhasil diubah, tetapi sesi belum dapat diperbarui. Silakan masuk kembali dengan kata sandi baru.':'Kata sandi gagal diperbarui. Pastikan kata sandi lama benar dan kata sandi baru memenuhi ketentuan.');}finally{setBusy(false);}
 }
 return <section className="profile-panel profile-form-panel"><h2>Keamanan</h2><p>Ubah kata sandi akun Anda secara aman.</p><form onSubmit={save}><label>Kata sandi lama<input name="oldPassword" type="password" autoComplete="current-password" required/></label><label>Kata sandi baru<input name="password" type="password" autoComplete="new-password" minLength={8} pattern="(?=.*[a-zA-Z])(?=.*[0-9]).{8,}" title="Minimal 8 karakter dengan setidaknya satu huruf dan satu angka." required/></label><label>Konfirmasi kata sandi baru<input name="passwordConfirm" type="password" autoComplete="new-password" minLength={8} pattern="(?=.*[a-zA-Z])(?=.*[0-9]).{8,}" title="Minimal 8 karakter dengan setidaknya satu huruf dan satu angka." required/></label><small>Gunakan minimal 8 karakter dengan setidaknya satu huruf dan satu angka.</small><div><button className="profile-primary" disabled={busy}>{busy?'Menyimpan…':'Ubah kata sandi'}</button></div>{message&&<p className={error?'error':'success'} role="status">{message}</p>}</form></section>;
}
