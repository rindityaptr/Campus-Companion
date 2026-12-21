import { useState } from 'react';
import { usePocketbaseRecords } from '@/hooks/use-pocketbase-records';
import { useConfirm } from '@/components/campus/confirm-dialog';

export function CommunityAdminReports({enabled,onOpenPost}:{enabled:boolean;onOpenPost:(id:string)=>void}) {
 const reports=usePocketbaseRecords('post_reports',{enabled,sort:'-created',realtime:true,expand:'owner'});
 const confirm=useConfirm();
 const [visible,setVisible]=useState(false); const [error,setError]=useState('');
 if(!enabled)return null;
 async function removeReport(id:string){
  if(!(await confirm({title:'Hapus laporan ini?',description:'Laporan akan dihapus secara permanen. Konten yang dilaporkan tetap tersimpan.',confirmLabel:'Ya, Hapus'})))return;
  try{await reports.remove(id);}catch{setError('Laporan tidak dapat dihapus.');}
 }
 return <section className="community-admin-reports"><h2>Laporan postingan</h2><button onClick={()=>setVisible(!visible)} aria-expanded={visible}>{visible?'Sembunyikan laporan':`Lihat laporan (${reports.records.length})`}</button>{visible&&(reports.isLoading?<p>Memuat laporan…</p>:reports.error?<p className="error">Laporan tidak dapat dimuat.</p>:reports.records.length?reports.records.map(report=><article key={report.id}><b>{report.expand?.owner?.name||'Pengguna'}</b>{report.reply&&<span className="badge" style={{marginLeft:8,background:'#eaf2ff',color:'#2179e8'}}>Komentar</span>}<p>{report.reason}</p><button onClick={()=>onOpenPost(report.post)}>Lihat postingan</button> · <button onClick={()=>void removeReport(report.id)}>Hapus laporan</button></article>):<p>Belum ada laporan.</p>)}{error&&<p className="error" role="alert">{error}</p>}</section>;
}
