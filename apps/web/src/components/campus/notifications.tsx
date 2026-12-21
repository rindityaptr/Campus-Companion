import { useState } from 'react';
import type { RecordModel } from 'pocketbase';
import { useNavigate } from 'react-router';
import { Bell, BellOff, CheckCheck, CheckCircle2, ClipboardList, FileText, MessageCircle, RefreshCw, Reply, Trash2, XCircle } from 'lucide-react';
import { usePocketbaseRecords } from '@/hooks/use-pocketbase-records';
import '@/components/campus/notifications.css';

type Kind = 'approved' | 'rejected' | 'new' | 'revision' | 'comment' | 'reply' | 'requirement' | 'info';

/** Jenis notifikasi dibaca dari isi pesan yang dibuat hook server (campus-evidence.pb.js). */
function kindOf(body: string): Kind {
  if (body.startsWith('Hasil verifikasi: Disetujui')) return 'approved';
  if (body.startsWith('Hasil verifikasi: Ditolak')) return 'rejected';
  if (body.startsWith('Bukti perbaikan')) return 'revision';
  if (body.startsWith('Bukti baru')) return 'new';
  if (body.startsWith('Komentar baru:')) return 'comment';
  if (body.startsWith('Balasan komentar:')) return 'reply';
  if (body.startsWith('Persyaratan baru:')) return 'requirement';
  return 'info';
}

const META: Record<Kind, { title: string; Icon: typeof Bell }> = {
  approved: { title: 'Bukti disetujui', Icon: CheckCircle2 },
  rejected: { title: 'Bukti ditolak', Icon: XCircle },
  new: { title: 'Bukti baru menunggu verifikasi', Icon: FileText },
  revision: { title: 'Bukti perbaikan masuk', Icon: RefreshCw },
  comment: { title: 'Komentar baru', Icon: MessageCircle },
  reply: { title: 'Balasan komentar', Icon: Reply },
  requirement: { title: 'Persyaratan baru', Icon: ClipboardList },
  info: { title: 'Pemberitahuan', Icon: Bell },
};

/** "Hasil verifikasi: Ditolak. Catatan" → "Catatan" (judul sudah menyebut statusnya). */
function detailOf(body: string, kind: Kind): string {
  if (kind === 'approved' || kind === 'rejected') {
    const rest = body.replace(/^Hasil verifikasi: (Disetujui|Ditolak)\.\s*/, '').trim();
    return rest ? `Catatan Dosen PA: ${rest}` : 'Tidak ada catatan tambahan.';
  }
  if (kind === 'comment' || kind === 'reply' || kind === 'requirement') return body.replace(/^[^:]+:\s*/, '');
  return body;
}

function timeAgo(value: string, now: number): string {
  const time = new Date(value.replace(' ', 'T')).getTime();
  if (Number.isNaN(time)) return '';
  const minutes = Math.max(0, Math.round((now - time) / 60000));
  if (minutes < 1) return 'Baru saja';
  if (minutes < 60) return `${minutes} menit lalu`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} jam lalu`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days} hari lalu`;
  return new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeZone: 'Asia/Jakarta' }).format(time);
}

function groupOf(value: string, now: number): string {
  const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' });
  const day = fmt.format(new Date(value.replace(' ', 'T')));
  if (day === fmt.format(now)) return 'Hari ini';
  if (day === fmt.format(now - 86400000)) return 'Kemarin';
  return 'Sebelumnya';
}

export function Notifications({ user }: { user: RecordModel | null }) {
  const navigate = useNavigate();
  const list = usePocketbaseRecords('notifications', { enabled: !!user, realtime: true, sort: '-created' });
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const now = Date.now();
  const unread = list.records.filter(n => !n.read);
  const shown = filter === 'unread' ? unread : list.records;
  const groups = ['Hari ini', 'Kemarin', 'Sebelumnya']
    .map(name => ({ name, items: shown.filter(n => groupOf(String(n.created || ''), now) === name) }))
    .filter(group => group.items.length);

  async function markRead(n: RecordModel) {
    if (n.read) return;
    try { await list.update(n.id, { read: true }); } catch { setError('Notifikasi gagal ditandai dibaca.'); }
  }
  async function markAll() {
    setBusy(true); setError('');
    try { for (const n of unread) await list.update(n.id, { read: true }); }
    catch { setError('Sebagian notifikasi gagal ditandai dibaca. Coba lagi.'); }
    finally { setBusy(false); }
  }
  async function remove(n: RecordModel) {
    try { await list.remove(n.id); } catch { setError('Notifikasi gagal dihapus.'); }
  }
  function open(n: RecordModel) {
    void markRead(n);
    const kind = kindOf(String(n.body || ''));
    const link = String(n.link || '');
    if (link.startsWith('/')) void navigate(link);
    else if (kind === 'comment' || kind === 'reply') void navigate('/?tab=community');
    else if (kind !== 'info') void navigate('/?tab=roadmap');
  }

  return <div className="notif-page">
    <div className="notif-heading">
      <div>
        <div className="eyebrow">PUSAT INFORMASI</div>
        <h1>Notifikasi</h1>
        <p>{list.isLoading ? 'Memuat…' : unread.length ? `${unread.length} notifikasi belum dibaca` : 'Semua notifikasi sudah dibaca'}</p>
      </div>
      <button className="notif-mark-all" disabled={!unread.length || busy} onClick={() => void markAll()}>
        <CheckCheck size={16} /> {busy ? 'Menandai…' : 'Tandai semua dibaca'}
      </button>
    </div>

    <div className="notif-tabs" role="group" aria-label="Filter notifikasi">
      <button className={filter === 'all' ? 'active' : ''} aria-pressed={filter === 'all'} onClick={() => setFilter('all')}>Semua <span>{list.records.length}</span></button>
      <button className={filter === 'unread' ? 'active' : ''} aria-pressed={filter === 'unread'} onClick={() => setFilter('unread')}>Belum dibaca <span>{unread.length}</span></button>
    </div>

    {error && <p className="error" role="alert">{error}</p>}
    {Boolean(list.error) && <p className="error" role="alert">Notifikasi tidak dapat dimuat. Periksa koneksi dan coba lagi.</p>}

    {list.isLoading && !list.records.length ? <div className="notif-empty"><Bell size={30} /><p>Memuat notifikasi…</p></div>
      : !groups.length ? <div className="notif-empty"><BellOff size={30} /><h3>{filter === 'unread' ? 'Tidak ada notifikasi baru' : 'Belum ada notifikasi'}</h3><p>Kabar tentang verifikasi bukti persyaratan akan muncul di sini.</p></div>
        : groups.map(group => <section className="notif-group" key={group.name}>
          <h2>{group.name}</h2>
          <div className="notif-list">
            {group.items.map(n => {
              const body = String(n.body || '');
              const kind = kindOf(body);
              const { title, Icon } = META[kind];
              return <article key={n.id} className={`notif-item ${kind}${n.read ? '' : ' unread'}`}>
                <button className="notif-main" onClick={() => open(n)}>
                  <span className="notif-icon"><Icon size={19} /></span>
                  <span className="notif-copy">
                    <b>{title}{!n.read && <i className="notif-dot" aria-label="Belum dibaca" />}</b>
                    <span>{detailOf(body, kind)}</span>
                    <small>{timeAgo(String(n.created || ''), now)}</small>
                  </span>
                </button>
                <div className="notif-actions">
                  {!n.read && <button onClick={() => void markRead(n)} aria-label="Tandai dibaca" title="Tandai dibaca"><CheckCheck size={16} /></button>}
                  <button onClick={() => void remove(n)} aria-label="Hapus notifikasi" title="Hapus"><Trash2 size={16} /></button>
                </div>
              </article>;
            })}
          </div>
        </section>)}
  </div>;
}

/** Jumlah notifikasi belum dibaca, ikut berubah secara realtime. */
export function useUnreadNotifications(enabled: boolean): number {
  const list = usePocketbaseRecords('notifications', { enabled, realtime: true, filter: 'read = false' });
  return list.records.filter(n => !n.read).length;
}