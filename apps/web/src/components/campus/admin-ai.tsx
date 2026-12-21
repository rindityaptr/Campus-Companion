import { useState, type FormEvent } from 'react';
import { BookOpen, MessageSquare, RefreshCw, ShieldCheck, Sparkles, Users } from 'lucide-react';
import type { RecordModel } from 'pocketbase';
import { useAuth } from '@/hooks/use-auth';
import { usePocketbaseRecords } from '@/hooks/use-pocketbase-records';
import { useAdminAiHistory } from '@/hooks/use-admin-ai-history';
import { aiLogText, aiUsers, type AiGuide } from '@/lib/admin-ai';
import { AdminAiFaq } from '@/components/campus/admin-ai-faq';
import { AdminAiUsers } from '@/components/campus/admin-ai-users';
import { AdminAiLogs } from '@/components/campus/admin-ai-logs';
import '@/components/campus/admin-ai.css';

type Filters = { query: string; user: string; start: string; end: string };
const initialFilters: Filters = { query: '', user: 'all', start: '', end: '' };
const dateInWib = (value: string) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Date(date.getTime() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
};

export function AdminAi({ accounts, accountsLoading, accountsError, reloadAccounts }: { accounts: RecordModel[]; accountsLoading: boolean; accountsError: boolean; reloadAccounts: () => Promise<void> }) {
  const { user, isLoading } = useAuth();
  const allowed = !isLoading && user?.role === 'admin';
  const knowledge = usePocketbaseRecords<AiGuide>('knowledge', { enabled: allowed, sort: 'title' });
  const [section, setSection] = useState('users');
  const [draft, setDraft] = useState<Filters>(initialFilters);
  const [filters, setFilters] = useState<Filters>(initialFilters);
  const history = useAdminAiHistory(allowed, filters);
  const [filterError, setFilterError] = useState('');
  if (isLoading) return <div className="admin-page ai-admin-empty">Memuat akses Admin AI…</div>;
  if (!allowed) return <div className="admin-page ai-admin-empty"><h1>Akses terbatas</h1><p>Dashboard Admin AI hanya tersedia untuk Admin.</p></div>;

  const activeGuides = knowledge.records.filter(guide => !guide.inactive);
  const allUsers = aiUsers(history.records, accounts);
  const selectableUsers = new Map(allUsers.map(item => [item.id, { id: item.id, name: item.name, identifier: item.identifier }]));
  for (const account of accounts) selectableUsers.set(account.id, { id: account.id, name: String(account.name || 'Nama tidak tersedia'), identifier: String(account.nim || account.nidn || account.email || account.id) });
  const datedLogs = history.records.filter(log => {
    const day = dateInWib(log.created);
    return (!filters.start || day >= filters.start) && (!filters.end || day <= filters.end);
  });
  const datedUsers = aiUsers(datedLogs, accounts);
  const query = filters.query.trim().toLocaleLowerCase('id-ID');
  const userMatches = new Set(datedUsers.filter(item => `${item.name} ${item.identifier} ${item.id}`.toLocaleLowerCase('id-ID').includes(query)).map(item => item.id));
  const matchedLogs = datedLogs.filter(log => (filters.user === 'all' || log.userId === filters.user) && (!query || userMatches.has(log.userId) || aiLogText(log).toLocaleLowerCase('id-ID').includes(query)));
  const matchedIds = new Set(matchedLogs.map(log => log.userId));
  const matchedUsers = datedUsers.filter(item => matchedIds.has(item.id));
  const logsLoading = history.isLoading;
  const value = (count: number) => history.error ? '—' : logsLoading ? '…' : String(count);
  const refresh = () => { void history.reload(); void knowledge.reload(); void reloadAccounts(); };
  function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (draft.start && draft.end && draft.start > draft.end) { setFilterError('Tanggal mulai tidak boleh setelah tanggal akhir.'); return; }
    setFilterError(''); setFilters({ ...draft });
  }
  function showHistory(id: string) {
    const next = { ...filters, user: id, query: '' };
    setDraft(next); setFilters(next); setFilterError(''); setSection('logs');
  }
  const filtered = Boolean(filters.query || filters.start || filters.end || filters.user !== 'all');
  return <div className="admin-page ai-admin"><div className="admin-heading"><div><div className="ai-admin-eyebrow"><ShieldCheck size={15}/> KHUSUS ADMIN</div><h1>Dashboard Admin AI</h1><p>Pantau penggunaan AI Advisor, tinjau percakapan, dan akses FAQ resmi kampus.</p></div><button className="button admin-outline ai-admin-refresh" disabled={logsLoading || knowledge.isLoading || accountsLoading} onClick={refresh}><RefreshCw size={15}/>{logsLoading || knowledge.isLoading || accountsLoading ? 'Memuat…' : 'Muat ulang data'}</button></div><div className="ai-admin-notice"><ShieldCheck size={18}/><p>Log percakapan bersifat privat dan hanya dapat ditinjau Admin untuk pengelolaan AI. Pengguna lain tetap hanya dapat membaca riwayat miliknya sendiri.</p></div><div className="admin-stats ai-admin-stats">{[{ label: 'Pengguna AI', count: allUsers.length, Icon: Users }, { label: 'Pertanyaan tersimpan', count: history.records.filter(log => log.role === 'user').length, Icon: MessageSquare }, { label: 'Jawaban AI tersimpan', count: history.records.filter(log => log.role === 'assistant').length, Icon: Sparkles }].map(({ label, count, Icon }) => <div className="admin-stat" key={label}><span className="admin-icon blue"><Icon size={21}/></span><div><strong>{value(count)}</strong><small>{label}</small></div></div>)}<div className="admin-stat"><span className="admin-icon green"><BookOpen size={21}/></span><div><strong>{knowledge.error ? '—' : knowledge.isLoading ? '…' : activeGuides.length}</strong><small>FAQ / panduan aktif</small></div></div></div><p className="ai-admin-muted">Ringkasan, pencarian, FAQ, dan ekspor dihitung dari {history.records.length} pesan yang telah dimuat dari {history.totalItems} pesan pada filter tanggal/pengguna aktif. Muat pesan berikutnya untuk memperluas hasil. Penghapusan riwayat mengurangi jumlah tersebut; ini bukan audit permanen.</p><nav className="ai-admin-nav" aria-label="Bagian dashboard Admin AI">{[['users', 'Pengguna AI', Users], ['logs', 'Histori chat log', MessageSquare], ['faq', 'FAQ & pertanyaan berulang', BookOpen]].map(([id, label, Icon]) => { const I = Icon as typeof Users; return <button key={String(id)} aria-pressed={section === id} onClick={() => setSection(String(id))}><I size={17}/>{String(label)}</button>; })}</nav>{Boolean(history.error) && <div className="ai-admin-error" role="alert">Histori AI belum dapat dimuat. FAQ tetap dapat digunakan. <button onClick={() => void history.reload()}>Coba lagi</button></div>}{accountsError && <div className="ai-admin-error" role="alert">Profil pengguna belum dapat dimuat. ID pemilik log tetap ditampilkan. <button onClick={() => void reloadAccounts()}>Coba lagi</button></div>}{section !== 'faq' && <><form className="ai-admin-filters" onSubmit={apply}><label><span>Pencarian</span><input value={draft.query} onChange={event => setDraft({ ...draft, query: event.target.value })} placeholder="Nama, identitas, atau isi pesan…"/></label><label><span>Pengguna</span><select value={draft.user} onChange={event => setDraft({ ...draft, user: event.target.value })}><option value="all">Semua pengguna</option>{[...selectableUsers.values()].map(item => <option value={item.id} key={item.id}>{item.name} · {item.identifier}</option>)}</select></label><label><span>Dari tanggal (WIB)</span><input type="date" value={draft.start} onChange={event => setDraft({ ...draft, start: event.target.value })}/></label><label><span>Sampai tanggal (WIB)</span><input type="date" value={draft.end} onChange={event => setDraft({ ...draft, end: event.target.value })}/></label><div className="ai-admin-filter-actions"><button className="button primary" disabled={logsLoading}>Terapkan</button><button type="button" className="button admin-outline" onClick={() => { setFilters(initialFilters); setDraft(initialFilters); setFilterError(''); }}>Reset</button></div></form>{filterError && <p className="error" role="alert">{filterError}</p>}{filtered && <p className="ai-admin-muted">Filter aktif · {matchedUsers.length} pengguna · {matchedLogs.length} pesan cocok. Jumlah pertanyaan dan jawaban per pengguna dihitung pada rentang tanggal yang dipilih.</p>}{(logsLoading && !history.records.length) || accountsLoading ? <div className="ai-admin-loading" role="status"><span/>Memuat log dan pengguna AI…</div> : !history.error && (section === 'users' ? <AdminAiUsers users={matchedUsers} onHistory={showHistory}/> : <AdminAiLogs key={JSON.stringify(filters)} logs={matchedLogs} users={allUsers} selectedUser={filters.user}/>)}</>}{section === 'faq' && (knowledge.error ? <div className="ai-admin-error" role="alert">FAQ belum dapat dimuat. <button onClick={() => void knowledge.reload()}>Coba lagi</button></div> : knowledge.isLoading ? <div className="ai-admin-loading" role="status"><span/>Memuat FAQ kampus…</div> : <AdminAiFaq guides={activeGuides} logs={history.records} logsAvailable={!logsLoading && !history.error}/>)}{history.hasMore && <div className="ai-admin-filter-actions"><button type="button" className="button admin-outline" disabled={logsLoading} onClick={() => void history.loadMore()}>{logsLoading ? 'Memuat…' : 'Muat pesan berikutnya'}</button><span className="ai-admin-muted">{history.records.length} dari {history.totalItems} pesan dimuat</span></div>}<p className="ai-admin-note">Sumber: Basis Pengetahuan dan histori Integrated AI yang sudah tersedia. Tidak ada pengguna, pertanyaan, atau percakapan contoh yang ditambahkan. Log lampiran hanya ditampilkan sebagai jumlah gambar.</p></div>;
}
