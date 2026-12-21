import { useState } from 'react';
import { Link } from 'react-router';
import { BookOpen, Download, Search } from 'lucide-react';
import { useAuth } from '@/hooks/use-auth';
import { downloadCsv } from '@/lib/csv-export';
import { frequentAiQuestions, type AiGuide, type AiLog } from '@/lib/admin-ai';

export function AdminAiFaq({ guides, logs, logsAvailable }: { guides: AiGuide[]; logs: AiLog[]; logsAvailable: boolean }) {
  const { user, isLoading } = useAuth();
  const [exportError, setExportError] = useState('');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const categories = [...new Set(guides.map(guide => guide.category).filter((value): value is string => Boolean(value)))].sort();
  const filtered = guides.filter(guide => (category === 'all' || guide.category === category) && `${guide.title} ${guide.body}`.toLocaleLowerCase('id-ID').includes(query.trim().toLocaleLowerCase('id-ID')));
  const repeated = frequentAiQuestions(logs);
  const canExport = !isLoading && user?.role === 'admin';
  function exportFaq() {
    if (!canExport || !filtered.length) return;
    setExportError('');
    try {
      downloadCsv('faq-admin-ai.csv', ['ID panduan', 'Pertanyaan / judul', 'Jawaban / panduan', 'Kategori'], filtered.map(guide => [guide.id, guide.title, guide.body, guide.category || 'Tanpa kategori']));
    } catch {
      setExportError('Ekspor FAQ gagal. Silakan coba lagi.');
    }
  }
  return <div className="ai-admin-faq-grid"><section className="admin-table-card"><div className="ai-admin-section-heading"><h2><BookOpen size={18}/> FAQ & panduan kampus</h2><div className="ai-admin-export-actions"><Link className="admin-inline-link" to="/?tab=knowledge">Kelola FAQ →</Link>{canExport && <button type="button" className="button admin-outline ai-admin-export" disabled={!filtered.length} onClick={exportFaq}><Download size={15}/>Ekspor CSV</button>}</div></div><p className="ai-admin-muted">Diambil dari panduan aktif dalam Basis Pengetahuan AI. Jawaban berikut merupakan isi panduan yang tersimpan, bukan jawaban baru dari AI.</p><div className="ai-admin-faq-filter"><label><span>Cari FAQ</span><div className="ai-admin-search"><Search size={16}/><input value={query} onChange={event => setQuery(event.target.value)} placeholder="Cari pertanyaan atau jawaban…"/></div></label><label><span>Kategori</span><select value={category} onChange={event => setCategory(event.target.value)}><option value="all">Semua kategori</option>{categories.map(item => <option key={item} value={item}>{item}</option>)}</select></label></div><p className="ai-admin-muted">{filtered.length} panduan aktif ditemukan · Ekspor mengikuti pencarian dan kategori yang dipilih.</p>{exportError && <p className="ai-admin-error" role="alert">{exportError}</p>}{filtered.length ? filtered.map(guide => <details className="ai-admin-faq" key={guide.id}><summary>{guide.title}<small>{guide.category || 'Tanpa kategori'}</small></summary><p>{guide.body}</p></details>) : <div className="ai-admin-empty"><h3>{guides.length ? 'Tidak ada FAQ yang cocok' : 'Belum ada panduan aktif'}</h3><p>{guides.length ? 'Ubah kata pencarian atau kategori.' : 'Tambahkan atau aktifkan panduan melalui Basis Pengetahuan.'}</p></div>}</section><aside className="admin-table-card"><h2>Pertanyaan berulang</h2><p className="ai-admin-muted">Pertanyaan yang sama setelah normalisasi huruf, spasi, dan tanda baca akhir. Hanya dihitung dari pesan pengguna yang masih tersimpan.</p>{!logsAvailable ? <p className="ai-admin-muted">Log belum tersedia untuk dihitung.</p> : repeated.length ? <ol className="ai-admin-repeated">{repeated.map((item, index) => <li key={index}><p>{item.text}</p><span>{item.count} kali ditanyakan</span></li>)}</ol> : <div className="ai-admin-empty"><h3>Belum ada pertanyaan berulang</h3><p>Tidak ada pertanyaan yang muncul lebih dari sekali dalam log yang tersedia.</p></div>}<p className="ai-admin-note">Frekuensi tidak menandakan jawaban sudah disahkan. Tinjau pertanyaan sebelum menambahkannya sebagai panduan resmi.</p></aside></div>;
}
