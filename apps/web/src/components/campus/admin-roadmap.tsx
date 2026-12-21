import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import type { RecordModel } from 'pocketbase';
import { pocketbaseClient as pb } from '@/lib/pocketbase-client';
import { useConfirm } from '@/components/campus/confirm-dialog';

export function AdminRoadmap({ requirements, loading, error, reload }: { requirements: RecordModel[]; loading: boolean; error: boolean; reload: () => void }) {
 const confirm = useConfirm();
 const [params] = useSearchParams(); const navigate = useNavigate();
 const [query, setQuery] = useState('');
 const [message, setMessage] = useState('');
 const [busy, setBusy] = useState(false);
 const form = params.get('form');
 const selected = requirements.find(r => r.id === params.get('requirement'));
 const categories = Array.from(new Set(['Akademik', 'Non-Akademik', ...requirements.map(r => String(r.category || '')).filter(Boolean)]));
 const displayed = requirements.filter(r => (!params.get('requirement') || r.id === params.get('requirement')) && `${r.title} ${r.description || ''} ${r.category || ''}`.toLocaleLowerCase('id').includes(query.trim().toLocaleLowerCase('id')));
 async function save(event: FormEvent<HTMLFormElement>) {
  event.preventDefault(); setBusy(true); setMessage('');
  const values = new FormData(event.currentTarget);
  const data = { title: String(values.get('title') || '').trim(), category: String(values.get('category') || ''), description: String(values.get('description') || '').trim(), deadline: String(values.get('deadline') || '').trim() };
  if (!data.title || !data.category) { setMessage('Judul dan kategori wajib diisi.'); setBusy(false); return; }
  try {
   if (form === 'edit' && selected) await pb.collection('requirements').update(selected.id, data);
   else if (form === 'new') await pb.collection('requirements').create({ ...data, order: Math.max(0, ...requirements.map(r => Number(r.order) || 0)) + 1 });
   else throw new Error('Persyaratan tidak ditemukan');
   reload(); void navigate('/?tab=manage');
  } catch { setMessage('Persyaratan tidak dapat disimpan. Periksa isian dan coba lagi.'); }
  finally { setBusy(false); }
 }
 async function remove(item: RecordModel) {
  if (!(await confirm({ title: `Hapus persyaratan “${item.title}”?`, description: 'Persyaratan akan dihapus dari roadmap. Bukti yang sudah ada mungkin mencegah penghapusan.', confirmLabel: 'Ya, Hapus' }))) return;
  setMessage(''); setBusy(true);
  try { await pb.collection('requirements').delete(item.id); reload(); }
  catch { setMessage('Persyaratan tidak dapat dihapus. Periksa apakah masih ada bukti terkait.'); }
  finally { setBusy(false); }
 }
 if ((form === 'new' || form === 'edit') && error) return <div className="admin-page"><Link className="admin-back" to="/?tab=manage">← Kembali ke Kelola Roadmap</Link><p className="error" role="alert">Data persyaratan tidak dapat dimuat. Coba muat ulang halaman.</p></div>;
 if (form === 'new' || form === 'edit') return <div className="admin-page admin-roadmap"><Link className="admin-back" to="/?tab=manage">← Kembali ke Kelola Roadmap</Link><section className="admin-form-card"><h1>{form === 'edit' ? 'Edit Persyaratan Roadmap' : 'Tambah Persyaratan Roadmap'}</h1>{form === 'edit' && !selected ? <p>{loading ? 'Memuat persyaratan…' : 'Persyaratan tidak ditemukan.'}</p> : <form onSubmit={save} key={selected?.id || 'new'}><label>Judul Persyaratan<input name="title" defaultValue={selected?.title || ''} placeholder="Contoh: Mengikuti seminar akademik" required maxLength={200}/></label><label>Kategori<select name="category" defaultValue={selected?.category || ''} required><option value="" disabled>Pilih Kategori</option>{categories.map(category=><option key={category} value={category}>{category}</option>)}</select></label><label>Deskripsi<textarea name="description" defaultValue={selected?.description || ''} placeholder="Masukkan deskripsi persyaratan"/></label><label>Tenggat <span className="admin-optional">(opsional)</span><input name="deadline" defaultValue={selected?.deadline || ''} placeholder="Contoh: 30 Juni 2027"/></label>{message&&<p className="error" role="alert">{message}</p>}<div className="admin-form-actions"><button className="button primary" disabled={busy}>{busy?'Menyimpan…':form==='edit'?'Simpan Perubahan':'Tambah Persyaratan'}</button><Link className="admin-cancel" to="/?tab=manage">Batal</Link></div></form>}</section></div>;
 return <div className="admin-page admin-roadmap"><div className="admin-heading"><div><h1>Kelola Roadmap</h1><p>Daftar persyaratan kelulusan yang tampil di halaman My Roadmap mahasiswa.</p></div><Link className="button primary" to="/?tab=manage&form=new">＋ Tambah Persyaratan</Link></div>
  <section className="admin-table-card"><div className="admin-table-tools"><label className="admin-search-label"><span className="sr-only">Cari persyaratan</span><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Cari persyaratan roadmap…"/></label>{params.get('requirement')&&<Link className="admin-inline-link" to="/?tab=manage">Tampilkan semua persyaratan</Link>}</div>{message&&<p className="error" role="alert">{message}</p>}{error?<p className="error" role="alert">Data persyaratan tidak dapat dimuat.</p>:loading&&!requirements.length?<p className="admin-empty">Memuat persyaratan…</p>:<div className="table-wrap"><table className="admin-table"><thead><tr><th>No.</th><th>Judul</th><th>Kategori</th><th>Aksi</th></tr></thead><tbody>{displayed.map((r,i)=><tr key={r.id}><td>{i+1}</td><td><strong>{r.title}</strong>{r.description&&<small>{r.description}</small>}</td><td><span className={`admin-category ${String(r.category).toLowerCase()==='akademik'?'academic':'nonacademic'}`}>{r.category || 'Lainnya'}</span></td><td><div className="admin-row-actions"><Link className="admin-edit" to={`/?tab=manage&form=edit&requirement=${encodeURIComponent(r.id)}`}>Edit</Link><button className="admin-delete" disabled={busy} onClick={()=>void remove(r)}>Hapus</button></div></td></tr>)}</tbody></table>{!displayed.length&&<p className="admin-empty">Tidak ada persyaratan yang ditemukan.</p>}</div>}</section>
 </div>;
}
