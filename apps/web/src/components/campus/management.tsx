import { useState } from 'react';
import type { RecordModel } from 'pocketbase';
import { pocketbaseClient as pb } from '@/lib/pocketbase-client';
import { Notifications } from '@/components/campus/notifications';
import { AdvisorStudents } from '@/components/campus/advisor-students';
export function Management({tab, user, students, requirements, evidence, reload, loading = false}: {tab: string; user: RecordModel | null; students: RecordModel[]; requirements: RecordModel[]; evidence: RecordModel[]; reload: () => void; loading?: boolean;}) {
 const [message,setMessage]=useState('');const admin=user?.role==='admin';
 async function save(collection:string,id:string,data:Record<string,unknown>){try{await pb.collection(collection).update(id,data);setMessage('Perubahan berhasil disimpan.');reload();}catch{setMessage('Perubahan gagal. Periksa hak akses dan isian Anda.');}}
 if(tab==='notifications')return <Notifications user={user}/>;
 if(tab==='students' && !admin) {return ( <AdvisorStudents user={user} students={students} requirements={requirements} evidence={evidence} loading={loading} reload={reload} />);}
 if (tab === 'students') return <><h1>{admin ? 'Mahasiswa & Dosen PA' : 'Mahasiswa bimbingan'}</h1><section className="panel table-wrap"><table><thead><tr><th>Nama / NIM</th><th>Angkatan</th><th>Progres</th><th>Dosen PA</th><th>Status</th></tr></thead><tbody>{students.filter(s => s.role === 'mahasiswa').map(s => { const done = evidence.filter(e => e.owner === s.id && e.status === 'Disetujui').length; return <tr key={s.id}><td><strong>{s.name}</strong><small>{s.nim || s.email}</small></td><td>{s.angkatan || '—'}</td><td>{requirements.length ? Math.round(done / requirements.length * 100) : 0}%</td><td>{admin ? <select value={s.pa || ''} onChange={e => save('users', s.id, { pa: e.target.value })}><option value="">Belum ditetapkan</option>{students.filter(u => u.role === 'dosen' && !u.disabled).map(u => <option key={u.id} value={u.id}>{u.name}</option>)}</select> : user?.name}</td><td><span className={`badge ${done < requirements.length / 2 ? 'amber' : 'green'}`}>{done < requirements.length / 2 ? 'Perlu perhatian' : 'Dalam progres'}</span></td></tr>; })}</tbody></table>{!students.filter(s => s.role === 'mahasiswa').length && <p className="empty">Belum ada mahasiswa bimbingan.</p>}</section>{admin && <>
</>}{message&&<p role="status">{message}</p>}</>;
 if(!admin)return <section className="panel empty">Halaman ini khusus Admin.</section>;
 return <section className="panel empty">Halaman tidak ditemukan.</section>;
}