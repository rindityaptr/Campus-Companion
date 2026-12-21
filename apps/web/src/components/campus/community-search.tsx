import { useState } from 'react';
import { Search, X } from 'lucide-react';
import { useCampusSearch } from '@/hooks/use-campus-search';

export function CommunitySearch({query,onQuery,onOpen}:{query:string;onQuery:(value:string)=>void;onOpen:(id:string)=>void}) {
 const [open,setOpen]=useState(false);
 const result=useCampusSearch(open ? query : '', 'community');
 return <div className="community-search-wrap search-scope" onBlur={event=>{if(!event.currentTarget.contains(event.relatedTarget))setOpen(false);}} onKeyDown={event=>{if(event.key==='Escape')setOpen(false);}}>
  <div className="community-search"><Search size={17}/><input autoComplete="off" value={query} onChange={event=>{onQuery(event.target.value);setOpen(true);}} onFocus={()=>setOpen(true)} aria-label="Cari postingan atau event" aria-expanded={open&&Boolean(query.trim())} placeholder="Cari diskusi atau event..."/>{query&&<button type="button" aria-label="Hapus pencarian" onClick={()=>{onQuery('');setOpen(false);}}><X size={16}/></button>}</div>
  {open&&query.trim()&&<div className="search-dropdown community-search-results" role="region" aria-label="Hasil pencarian community" onMouseDown={event=>event.preventDefault()}>{result.loading?<p role="status">Mencari…</p>:result.error?<p role="alert">Pencarian belum tersedia. Periksa koneksi dan coba lagi.</p>:result.posts.length?result.posts.map(post=><button key={post.id} onClick={()=>{setOpen(false);onQuery('');onOpen(post.id);}}><small>{post.kind==='event'?'Event':'Diskusi'} · {post.author_name || 'Pengguna'}</small><span>{post.title || String(post.body).slice(0,100)}</span></button>):<p>Tidak ada hasil yang cocok.</p>}</div>}
 </div>;
}