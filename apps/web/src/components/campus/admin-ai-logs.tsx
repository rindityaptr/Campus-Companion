import { useState } from 'react';
import { Download, MessageSquare } from 'lucide-react';
import { useAuth } from '@/hooks/use-auth';
import { downloadCsv } from '@/lib/csv-export';
import { aiDate, aiLogAttachments, aiLogText, type AiLog, type AiUser } from '@/lib/admin-ai';

export function AdminAiLogs({ logs, users, selectedUser }: { logs: AiLog[]; users: AiUser[]; selectedUser: string }) {
  const { user, isLoading } = useAuth();
  const [exportError, setExportError] = useState('');
  const [page, setPage] = useState(1);
  const [order, setOrder] = useState(selectedUser === 'all' ? 'newest' : 'oldest');
  const [role, setRole] = useState('all');
  const profiles = new Map(users.map(user => [user.id, user]));
  const sorted = logs.filter(log => role === 'all' || log.role === role).slice().sort((a, b) => {
    const comparison = a.created.localeCompare(b.created) || (a.role === b.role ? a.id.localeCompare(b.id) : a.role === 'user' ? -1 : 1);
    return order === 'oldest' ? comparison : -comparison;
  });
  const pageCount = Math.max(1, Math.ceil(sorted.length / 20));
  const currentPage = Math.min(page, pageCount);
  const visible = sorted.slice((currentPage - 1) * 20, currentPage * 20);
  const canExport = !isLoading && user?.role === 'admin';
  function exportLogs() {
    if (!canExport || !sorted.length) return;
    setExportError('');
    try {
      downloadCsv('chat-log-admin-ai.csv', ['ID log', 'ID pengguna', 'Nama pengguna', 'Identitas pengguna', 'Jenis pesan', 'Waktu (WIB)', 'Waktu tersimpan (UTC)', 'Isi pesan', 'Jumlah lampiran gambar'], sorted.map(log => {
        const profile = profiles.get(log.userId);
        return [log.id, log.userId, profile?.name || 'Nama tidak tersedia', profile?.identifier || log.userId, log.role === 'user' ? 'Pertanyaan pengguna' : log.role === 'assistant' ? 'Jawaban AI' : log.role, aiDate(log.created), log.created, aiLogText(log), aiLogAttachments(log)];
      }));
    } catch {
      setExportError('Ekspor histori chat gagal. Silakan coba lagi.');
    }
  }
  return <section className="admin-table-card"><div className="ai-admin-section-heading"><h2><MessageSquare size={18}/> Histori chat log</h2><div className="ai-admin-export-actions"><span className="ai-admin-muted">{sorted.length} pesan</span>{canExport && <button type="button" className="button admin-outline ai-admin-export" disabled={!sorted.length} onClick={exportLogs}><Download size={15}/>Ekspor CSV</button>}</div></div><p className="ai-admin-muted">Log berurutan per pesan; sistem belum menyimpan ID sesi percakapan. Pesan yang telah dihapus pengguna tidak dapat ditampilkan kembali. Waktu ditampilkan dalam WIB. Ekspor mencakup pesan yang sudah dimuat dan cocok dengan filter aktif, mengikuti urutan waktu yang dipilih, bukan hanya halaman tampilan ini. Muat pesan berikutnya di dashboard untuk memperluas ekspor.</p>{exportError && <p className="ai-admin-error" role="alert">{exportError}</p>}<div className="ai-admin-log-tools"><label><span>Jenis pesan</span><select value={role} onChange={event => { setRole(event.target.value); setPage(1); }}><option value="all">Pertanyaan & jawaban</option><option value="user">Pertanyaan pengguna</option><option value="assistant">Jawaban AI</option></select></label><label><span>Urutan waktu</span><select value={order} onChange={event => { setOrder(event.target.value); setPage(1); }}><option value="newest">Terbaru dahulu</option><option value="oldest">Terlama dahulu</option></select></label></div>{visible.length ? <div className="ai-admin-transcript">{visible.map(log => {
    const profile = profiles.get(log.userId);
    const text = aiLogText(log);
    const attachments = aiLogAttachments(log);
    return <article className={`ai-admin-message ${log.role === 'user' ? 'question' : 'answer'}`} key={log.id}><header><div><strong>{log.role === 'user' ? 'Pertanyaan pengguna' : 'Jawaban AI'}</strong><span>{profile?.name || 'Nama tidak tersedia'} · {profile?.identifier || log.userId}</span></div><time dateTime={log.created.replace(' ', 'T')}>{aiDate(log.created)}</time></header><p>{text || (attachments ? 'Pesan berisi lampiran gambar.' : 'Tidak ada teks jawaban atau pertanyaan yang tersimpan pada pesan ini.')}</p>{attachments > 0 && <small>{attachments} lampiran gambar · pratinjau tidak ditampilkan di log admin</small>}<footer>ID log: {log.id}</footer></article>;
  })}</div> : <div className="ai-admin-empty"><MessageSquare size={28}/><h3>Tidak ada log yang cocok</h3><p>Ubah pencarian, rentang tanggal, atau jenis pesan. Tidak ada riwayat contoh yang ditambahkan.</p></div>}{sorted.length > 0 && <nav className="ai-admin-pagination" aria-label="Halaman histori chat"><button className="button admin-outline" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}>Sebelumnya</button><span>Halaman {currentPage} dari {pageCount}</span><button className="button admin-outline" disabled={currentPage === pageCount} onClick={() => setPage(currentPage + 1)}>Berikutnya</button></nav>}</section>;
}
