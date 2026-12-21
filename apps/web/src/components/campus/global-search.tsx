import { useState } from 'react';
import { Search, X } from 'lucide-react';
import { useNavigate } from 'react-router';
import { useCampusSearch } from '@/hooks/use-campus-search';

export function GlobalSearch({ role, menus }: {role:string; menus:{id:string;label:string}[]}) {
 const [query,setQuery] = useState('');
 const [open,setOpen] = useState(false);
 const navigate=useNavigate();
 // Dosen tidak punya menu Community, jadi postingan Community tidak ditampilkan di pencarian dosen.
 const result=useCampusSearch(open ? query : '', 'global', role==='admin'||role==='dosen', role!=='dosen');
 const menuResults=menus.filter(item=>item.label.toLocaleLowerCase('id').includes(query.trim().toLocaleLowerCase('id')));
 const hasQuery=Boolean(query.trim());
 function go(path:string){setQuery('');setOpen(false);void navigate(path);}
 return <div className="global-search-wrap search-scope" onBlur={event=>{if(!event.currentTarget.contains(event.relatedTarget))setOpen(false);}} onKeyDown={event=>{if(event.key==='Escape')setOpen(false);}}>
  <div className="reference-search"><Search size={17}/><input autoComplete="off" value={query} onChange={event=>{setQuery(event.target.value);setOpen(true);}} onFocus={()=>setOpen(true)} onKeyDown={event=>{if(event.key==='Enter'){event.preventDefault();const first=event.currentTarget.closest('.global-search-wrap')?.querySelector<HTMLButtonElement>('.global-results > button');first?.click();}}} aria-label={role==='admin'?'Cari mahasiswa, roadmap, diskusi, atau menu':role==='dosen'?'Cari mahasiswa bimbingan, roadmap, atau menu':'Cari roadmap, diskusi, event, atau menu'} aria-expanded={open&&hasQuery} placeholder={role==='admin'?'Cari mahasiswa (nama, NIM, email)...':role==='dosen'?'Cari mahasiswa bimbingan, roadmap, atau menu...':'Cari roadmap, diskusi, atau menu...'}/>{query&&<button type="button" aria-label="Hapus pencarian" onClick={()=>{setQuery('');setOpen(false);}}><X size={16}/></button>}</div>
  {open&&hasQuery&&<div className="search-dropdown global-results" role="region" aria-label="Hasil pencarian global" onMouseDown={event=>event.preventDefault()}><div className="global-results-title"><b>Hasil pencarian</b></div>{result.loading?<p role="status">Mencari…</p>:result.error?<p role="alert">Pencarian belum tersedia. Periksa koneksi dan coba lagi.</p>:<>
   {menuResults.map(item=><button key={item.id} onClick={()=>go(`/?tab=${item.id}`)}><small>Menu</small>{item.label}</button>)}
   {result.students.map(item=><button key={item.id} onClick={()=>go(`/?tab=students&student=${encodeURIComponent(item.id)}`)}><small>Mahasiswa · {item.nim || item.email}</small>{item.name || 'Mahasiswa'}</button>)}
   {result.requirements.map(item=><button key={item.id} onClick={()=>go(role==='admin'?`/?tab=manage&requirement=${encodeURIComponent(item.id)}`:`/?tab=roadmap&requirement=${encodeURIComponent(item.id)}`)}><small>Roadmap</small>{item.title}</button>)}
   {result.posts.map(item=><button key={item.id} onClick={()=>go(`/?tab=community&post=${encodeURIComponent(item.id)}`)}><small>{item.kind==='event'?'Event':'Diskusi'} · {item.author_name || 'Pengguna'}</small>{item.title||String(item.body).slice(0,100)}</button>)}
   {!menuResults.length&&!result.students.length&&!result.requirements.length&&!result.posts.length&&<p>Tidak ada hasil yang cocok.</p>}
  </>}</div>}
 </div>;
}