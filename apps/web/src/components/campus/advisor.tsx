import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Sparkles, Send, BookOpen, History, RotateCcw, Route, FileCheck2, CalendarClock, GraduationCap, AlertCircle, MailCheck, ShieldCheck, Search } from 'lucide-react';
import { Link } from 'react-router';
import { sendMessage, loadChatHistory, clearChatHistory, type ChatMessage } from '@/api/integrated-ai-api';
import { pocketbaseClient as pb } from '@/lib/pocketbase-client';
import { searchKnowledge } from '@/lib/bm25';
import { formatAdvisorAnswer } from '@/lib/advisor-answer';
import { censorAdvisorMessage } from '@/lib/advisor-censor';
import type { RecordModel } from 'pocketbase';
import { AdvisorAvatar, AdvisorIllustration } from '@/components/campus/advisor-illustration';
import { useConfirm } from '@/components/campus/confirm-dialog';
import '@/components/campus/advisor.css';

const SUGGESTIONS = [
  { Icon: Route, title: 'Langkah berikutnya', hint: 'Apa yang perlu saya kerjakan dulu?', prompt: 'Apa langkah berikutnya untuk roadmap saya?' },
  { Icon: FileCheck2, title: 'Perbaiki bukti', hint: 'Bukti saya ditolak, harus bagaimana?', prompt: 'Bagaimana cara memperbaiki bukti yang ditolak atau perlu revisi?' },
  { Icon: GraduationCap, title: 'Syarat kelulusan', hint: 'Persyaratan apa yang belum selesai?', prompt: 'Persyaratan kelulusan apa saja yang belum saya selesaikan?' },
  { Icon: CalendarClock, title: 'Persiapan konsultasi PA', hint: 'Apa yang perlu saya bawa?', prompt: 'Bantu saya menyiapkan poin-poin untuk konsultasi dengan Dosen PA.' },
];

function firstName(name: unknown) {
  const words = String(name || '').replace(/,.*$/, '').trim().split(/\s+/).filter(Boolean);
  return words[0] || '';
}

function initials(name: unknown) {
  const words = String(name || '').trim().split(/\s+/).filter(Boolean);
  return ((words[0]?.[0] || 'A') + (words[1]?.[0] || '')).toUpperCase();
}

export function Advisor({ user, evidence, requirements, knowledge }: { user: RecordModel | null; evidence: RecordModel[]; requirements: RecordModel[]; knowledge: RecordModel[] }) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [query, setQuery] = useState('');
  const [draft, setDraft] = useState('');
  const confirm = useConfirm();
  const thread = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);

  // Gulir ke pesan terbaru di dalam area percakapan saja (halaman tidak ikut melompat).
  useEffect(() => {
    const el = thread.current;
    if (el && messages.length) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  }, [messages]);

  // Tinggi kolom ketik mengikuti isi (maks. ±6 baris).
  useEffect(() => {
    const el = input.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 168)}px`;
  }, [draft]);

  // Kirim dan simpan teks asli; sensor tetap diterapkan pada tampilan percakapan.
  // Fragmen mentah digabung, lalu jawaban utuh dirapikan oleh formatAdvisorAnswer.
  async function send(text: string) {
    if (!text.trim() || busy) return;
    setBusy(true); setError(''); setNotice('');
    setMessages(m => [...m, { role: 'user', content: text }, { role: 'assistant', content: '' }]);
    try {
      const answer = await sendMessage({
        text,
        onText: chunk => { setMessages(m => { const n = [...m]; n[n.length - 1] = { ...n[n.length - 1], content: n[n.length - 1].content + chunk }; return n; }); },
        onImage: url => setMessages(m => { const n = [...m]; n[n.length - 1] = { ...n[n.length - 1], images: [...(n[n.length - 1].images || []), url] }; return n; }),
      });
      setMessages(m => { const n = [...m]; n[n.length - 1] = { ...answer, content: formatAdvisorAnswer(answer.content) }; return n; });
    } catch (e) {
      const status = (e as { status?: number }).status;
      const detail = e instanceof Error && e.message ? e.message : '';
      setError(status === 401 ? 'Sesi Anda berakhir. Silakan keluar lalu masuk kembali.' : status === 403 ? 'Verifikasi email Anda terlebih dahulu. Periksa kotak masuk atau kirim ulang tautan verifikasi.' : status === 429 ? 'Terlalu banyak pesan. Coba lagi dalam satu menit.' : `AI belum dapat menjawab${detail ? ` (${detail})` : ''}. Gunakan hasil basis pengetahuan di bawah atau konsultasikan dengan PA.`);
      setMessages(m => m.slice(0, -1));
    } finally {
      setBusy(false);
      input.current?.focus();
    }
  }

  function submit() {
    const text = draft;
    if (!text.trim() || busy) return;
    setDraft('');
    void send(text);
  }

  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); submit(); }
  }

  async function loadHistory() {
    setError(''); setNotice('');
    try {
      setMessages((await loadChatHistory()).map(message => ({ ...message, content: message.role === 'assistant' ? formatAdvisorAnswer(message.content) : censorAdvisorMessage(message.content) })));
      await pb.collection('users').authRefresh();
      setNotice('Riwayat dimuat dan status verifikasi diperbarui.');
    } catch { setError('Riwayat tidak dapat dimuat.'); }
  }

  async function newSession() {
    const confirmed = await confirm({
      title: 'Mulai sesi baru?',
      description: 'Seluruh riwayat percakapan AI Anda akan dihapus permanen.',
      confirmLabel: 'Ya, hapus riwayat',
      cancelLabel: 'Batal',
      variant: 'danger',
    });
    if (!confirmed) return;
    setError(''); setNotice('');
    try { await clearChatHistory(); setMessages([]); }
    catch { setError('Riwayat gagal dihapus.'); }
  }

  async function resendVerification() {
    if (!user) return;
    setError('');
    try { await pb.collection('users').requestVerification(user.email); setNotice('Tautan verifikasi telah dikirim.'); }
    catch { setError('Pengiriman gagal. Coba lagi nanti.'); }
  }

  // Basis pengetahuan hanya tampil untuk selain mahasiswa (sama seperti sebelumnya).
  const showKnowledge = user?.role !== 'mahasiswa';
  const activeKnowledge = knowledge.filter(item => !item.inactive);
  const results = query ? searchKnowledge(activeKnowledge as (RecordModel & { title: string; body: string })[], query) : activeKnowledge;
  const name = firstName(user?.name);

  return (
    <div className="ai-advisor">
      <header className="ai-hero">
        <div className="ai-hero-copy">
          <span className="ai-eyebrow"><Sparkles size={13} /> Pendamping akademik cerdas</span>
          <h1>AI Advisor</h1>
          <p>Bantuan yang memahami roadmap, bukti, dan catatan PA Anda.</p>
        </div>
        <div className="ai-hero-stats" aria-label="Ringkasan data akademik">
          <span><b>{requirements.length}</b> persyaratan</span>
          <span><b>{evidence.length}</b> bukti tercatat</span>
        </div>
      </header>

      <div className={showKnowledge ? 'ai-layout with-side' : 'ai-layout'}>
        <section className="ai-chat" aria-label="Percakapan dengan Campus AI">
          <div className="ai-chat-top">
            <div className="ai-identity">
              <span className="ai-avatar"><AdvisorAvatar /></span>
              <div>
                <strong>Campus AI</strong>
                <small><i className={busy ? 'ai-dot busy' : 'ai-dot'} />{busy ? 'Sedang menulis jawaban…' : 'Siap membantu'}</small>
              </div>
            </div>
            {user && (
              <div className="ai-chat-actions">
                <button type="button" onClick={() => void loadHistory()} disabled={busy} title="Muat riwayat & perbarui verifikasi email"><History size={16} /><span>Riwayat</span></button>
                <button type="button" onClick={() => void newSession()} disabled={busy} title="Mulai sesi baru"><RotateCcw size={16} /><span>Sesi baru</span></button>
              </div>
            )}
          </div>

          <div className="ai-thread" ref={thread} aria-live="polite">
            {!user ? (
              <div className="ai-welcome">
                <AdvisorIllustration className="ai-illustration" />
                <h2>Advisor pribadimu, di satu tempat.</h2>
                <p>Masuk untuk berkonsultasi dan menyimpan riwayat percakapan.</p>
                <Link className="ai-login" to="/login">Masuk atau daftar</Link>
              </div>
            ) : !messages.length ? (
              <div className="ai-welcome">
                <AdvisorIllustration className="ai-illustration" />
                <h2>{name ? `Halo, ${name}!` : 'Halo!'} Apa yang ingin kamu capai hari ini?</h2>
                <p>Tanyakan persyaratan kelulusan, perbaikan bukti, atau persiapan konsultasi PA. Pilih salah satu topik untuk memulai.</p>
                <div className="ai-suggestions">
                  {SUGGESTIONS.map(({ Icon, title, hint, prompt }) => (
                    <button type="button" key={title} disabled={busy} onClick={() => void send(prompt)}>
                      <span className="ai-suggestion-icon"><Icon size={18} /></span>
                      <span><b>{title}</b><small>{hint}</small></span>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((m, i) => {
                const shown = m.role === 'assistant' ? formatAdvisorAnswer(m.content, !(busy && i === messages.length - 1)) : censorAdvisorMessage(m.content);
                return (
                  <div className={`ai-row ${m.role}`} key={i}>
                    {m.role === 'assistant'
                      ? <span className="ai-avatar sm"><AdvisorAvatar /></span>
                      : <span className="ai-user-avatar" aria-hidden="true">{initials(user?.name)}</span>}
                    <div className="ai-bubble">
                      <span className="ai-name">{m.role === 'user' ? 'Anda' : 'Campus AI'}</span>
                      {shown
                        ? <p>{shown}</p>
                        : <span className="ai-typing" aria-label="Menyiapkan jawaban…"><i /><i /><i /></span>}
                      {m.images?.map(src => <img key={src} src={src} alt="Hasil dari AI Advisor" width={500} height={300} />)}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {(error || notice || (user && !user.verified)) && (
            <div className="ai-status">
              {error && <p className="ai-alert" role="alert"><AlertCircle size={17} /><span>{error}</span></p>}
              {notice && !error && <p className="ai-notice" role="status"><ShieldCheck size={17} /><span>{notice}</span></p>}
              {user && !user.verified && (
                <button type="button" className="ai-verify" onClick={() => void resendVerification()}><MailCheck size={15} /> Kirim ulang verifikasi email</button>
              )}
            </div>
          )}

          {user?.role === 'mahasiswa' && (
            <div className="ai-status">
              <p className="ai-notice"><ShieldCheck size={17} /><span>Riwayat percakapan AI Advisor Anda dapat ditinjau oleh administrator berwenang untuk pengelolaan AI. Hindari membagikan informasi sensitif yang tidak diperlukan.</span></p>
            </div>
          )}

          {user && (
            <form className="ai-composer" onSubmit={e => { e.preventDefault(); submit(); }}>
              <div className="ai-input">
                <textarea
                  ref={input}
                  name="message"
                  rows={1}
                  value={draft}
                  onChange={e => setDraft(e.target.value)}
                  onKeyDown={onKeyDown}
                  placeholder="Tanyakan tentang perjalanan akademikmu…"
                  aria-label="Tulis pesan untuk Campus AI"
                  disabled={busy}
                />
                <button type="submit" className="ai-send" disabled={busy || !draft.trim()} aria-label="Kirim pesan"><Send size={18} /></button>
              </div>
              <div className="ai-composer-foot">
                <span className="ai-keys"><kbd>Enter</kbd> kirim · <kbd>Shift</kbd>+<kbd>Enter</kbd> baris baru</span>
                <span>AI tidak menggantikan keputusan resmi Dosen PA.</span>
              </div>
            </form>
          )}
        </section>

        {showKnowledge && (
          <aside className="ai-side" aria-label="Basis pengetahuan kampus">
            <div className="ai-side-head">
              <span className="ai-side-icon"><BookOpen size={18} /></span>
              <div>
                <h2>Basis pengetahuan kampus</h2>
                <p>Pencarian BM25 tetap tersedia saat AI tidak dapat menjawab.</p>
              </div>
            </div>
            <label className="ai-search">
              <Search size={16} />
              <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Cari panduan, bukti, konsultasi…" aria-label="Cari basis pengetahuan" />
            </label>
            <div className="ai-guides">
              {results.map(k => <article key={k.id}><h3>{k.title}</h3><p>{k.body}</p></article>)}
              {!results.length && <p className="ai-guides-empty">Belum ada panduan yang sesuai. Hubungi PA untuk informasi resmi.</p>}
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}