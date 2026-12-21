import { useState } from 'react';
import { CalendarDays, Check, CreditCard, Mail, Map, MessageCircle, MessageSquare } from 'lucide-react';
import type { RecordModel } from 'pocketbase';
import { pocketbaseClient as pb } from '@/lib/pocketbase-client';
import { usePocketbaseRecords } from '@/hooks/use-pocketbase-records';
import { ProfileAvatar } from '@/components/campus/profile-avatar';
import { ProfileSummary } from '@/components/campus/profile-summary';
import { ProfileEdit } from '@/components/campus/profile-edit';
import { ProfileSecurity } from '@/components/campus/profile-security';
import '@/components/campus/profile.css';

type Tab = 'summary' | 'edit' | 'security';
export function Profile({user,requirements,evidence,loading,academicError}:{user:RecordModel|null;requirements:RecordModel[];evidence:RecordModel[];loading:boolean;academicError:boolean}) {
 const [tab,setTab]=useState<Tab>('summary');
 const filter=user ? pb.filter('owner = {:id}',{id:user.id}) : 'id = ""';
 const posts=usePocketbaseRecords('posts',{enabled:!!user,filter,sort:'-created',realtime:true});
 const replies=usePocketbaseRecords('replies',{enabled:!!user,filter,sort:'-created',realtime:true});
 const events=usePocketbaseRecords('event_participations',{enabled:!!user,filter,sort:'-created',realtime:true,expand:'post'});
  if (!user) return null;
  
  // Tampilan khusus halaman Profile Dosen
  if (user.role === 'dosen') { return (<div className="profile-view profile-account-view"><section className="profile-hero"><div className="profile-cover" /><div className="profile-identity"><ProfileAvatar user={user} /><div className="profile-identity-copy"><h1>{user.name || 'Pengguna'}</h1><p>Dosen PA · {user.bidang_keahlian || 'Bidang keahlian belum diisi'}</p><div className="profile-pills"><span><CreditCard size={13} /> NIDN {user.nidn || 'Belum diisi'}</span>{user.email && (<span><Mail size={13} /> {user.email}</span>)}<span className={user.verified ? 'verified' : 'unverified'}><Check size={13} />{user.verified ? 'Terverifikasi' : 'Belum terverifikasi'}</span></div></div></div></section><ProfileEdit user={user} /><ProfileSecurity user={user} /></div>);}
 const student=user.role==='mahasiswa';
 const role=student?'Mahasiswa':user.role==='dosen'?'Dosen PA':'Admin';
 const own=evidence.filter(item=>item.owner===user.id).sort((a,b)=>String(b.updated||'').localeCompare(String(a.updated||'')));
 const completed=requirements.filter(req=>own.find(item=>item.requirement===req.id)?.status==='Disetujui').length;
 const progress=requirements.length?Math.round(completed/requirements.length*100):0;
 const stats=[
  {icon:Map, color:'mint',value:student?(academicError?'—':loading?'…':`${progress}%`):'—', label:student?(academicError?'Progres tidak tersedia':loading?'Memuat progres…':`Progres roadmap · ${completed}/${requirements.length} selesai`):'Roadmap khusus mahasiswa'},
  {icon:MessageSquare,color:'sky',value:posts.error?'—':posts.isLoading?'…':posts.records.length,label:'Postingan'},
  {icon:MessageCircle,color:'violet',value:replies.error?'—':replies.isLoading?'…':replies.records.length,label:'Komentar'},
  {icon:CalendarDays,color:'peach',value:events.error?'—':events.isLoading?'…':events.records.length,label:'Event diikuti'},
 ];
 return <div className="profile-view">
  <section className="profile-hero"><div className="profile-cover"/><div className="profile-identity"><ProfileAvatar user={user}/><div className="profile-identity-copy"><h1>{user.name || 'Pengguna'}</h1><p>{role} · {user.program_studi||'Program studi belum diisi'}{student?` · ${user.angkatan?`Angkatan ${user.angkatan}`:'Angkatan belum diisi'}`:''}</p><div className="profile-pills">{student&&<span><CreditCard size={13}/> NIM {user.nim||'Belum diisi'}</span>}{user.role==='dosen'&&<span><CreditCard size={13}/> NIDN {user.nidn||'Belum diisi'}</span>}{user.email&&<span><Mail size={13}/> {user.email}</span>}<span className={user.verified?'verified':'unverified'}><Check size={13}/>{user.verified?'Terverifikasi':'Belum terverifikasi'}</span></div></div></div></section>
  <section className="profile-stats" aria-label="Statistik aktivitas">{stats.map(({icon:Icon,color,value,label},index)=><div className="profile-stat" key={label}><span className={`profile-stat-icon ${color}`}><Icon size={20}/></span><div><strong>{value}</strong><small>{label}</small>{index===0&&student&&<span className="profile-stat-track"><i style={{width:`${progress}%`}}/></span>}</div></div>)}</section>
  {Boolean(posts.error||replies.error||events.error)&&<p className="error" role="alert">Sebagian statistik aktivitas belum dapat dimuat. Periksa koneksi Anda.</p>}
  <nav className="profile-tabs" aria-label="Pengaturan profil">{([{id:'summary',label:'Ringkasan'},{id:'edit',label:'Edit Profil'},{id:'security',label:'Keamanan'}] as const).map(item=><button key={item.id} className={tab===item.id?'active':''} aria-current={tab===item.id?'page':undefined} onClick={()=>setTab(item.id)}>{item.label}</button>)}</nav>
   {tab === 'summary' ? <ProfileSummary user={user} posts={posts.records} replies={replies.records} events={events.records} loading={posts.isLoading || replies.isLoading || events.isLoading} error={Boolean(posts.error || replies.error || events.error)} onEdit={() => setTab('edit')} /> :tab==='edit'?<ProfileEdit user={user}/>:<ProfileSecurity user={user}/>} </div>; }
