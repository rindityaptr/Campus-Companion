import { Link } from 'react-router';
import { BarChart3, BookOpen, Flag, Map, Settings, Sparkles, Users, UserRound } from 'lucide-react';
import type { RecordModel } from 'pocketbase';

type Props = { user: RecordModel | null; requirements: RecordModel[]; students: RecordModel[]; evidence: RecordModel[]; loading: boolean; error: boolean };

export function AdminDashboard({ user, requirements, students, evidence, loading, error }: Props) {
 const learners = students.filter(s => s.role === 'mahasiswa');
 const value = (count:number) => error ? '—' : loading ? '…' : String(count);
 const cards = [
  { title: 'Kelola Roadmap', value: value(requirements.length), description: 'Persyaratan roadmap yang terdaftar di sistem.', action: 'Kelola sekarang', to: '/?tab=manage', Icon: Map, color: 'blue' },
  { title: 'Data Mahasiswa', value: value(learners.length), description: 'Mahasiswa yang terdaftar di Campus Companion.', action: 'Lihat data', to: '/?tab=students', Icon: UserRound, color: 'green' },
  { title: 'Laporan Progres', value: value(evidence.filter(e => e.status === 'Menunggu Verifikasi').length), description: 'Bukti mahasiswa yang menunggu verifikasi.', action: 'Lihat laporan', to: '/?tab=reports', Icon: BarChart3, color: 'purple' },
  { title: 'Moderasi Community', value: '', description: 'Tinjau diskusi, event, dan laporan komunitas.', action: 'Buka Community', to: '/?tab=community', Icon: Flag, color: 'orange' },
  { title: 'Basis Pengetahuan', value: '', description: 'Kelola panduan untuk AI Advisor.', action: 'Kelola panduan', to: '/?tab=knowledge', Icon: BookOpen, color: 'blue' },
  { title: 'Admin AI', value: '', description: 'Tinjau FAQ, pengguna AI, dan histori chat yang tersimpan.', action: 'Buka Admin AI', to: '/?tab=ai-admin', Icon: Sparkles, color: 'blue' },
  { title: 'Pengaturan Akademik', value: '', description: 'Atur semester, jadwal, dan verifikasi akademik.', action: 'Lihat pengaturan', to: '/?tab=settings', Icon: Settings, color: 'green' },
 ];
 return <div className="admin-dashboard">
  <section className="admin-hero"><div className="admin-hero-copy"><h1>Hi, {user?.name || 'Admin'}! <span aria-hidden="true">👋</span></h1><h2>Selamat datang di Admin Dashboard!</h2><p>Kelola roadmap akademik, pantau kebutuhan mahasiswa, dan bantu mahasiswa mencapai target akademiknya.</p><Link className="button primary" to="/?tab=manage">Kelola Roadmap <span aria-hidden="true">→</span></Link></div><div className="admin-hero-art" aria-hidden="true"><i className="admin-cloud one"/><i className="admin-cloud two"/><i className="admin-mountain back"/><i className="admin-mountain front"/><i className="admin-flag"/></div></section>
  {error&&<p className="error" role="alert">Sebagian data dashboard tidak dapat dimuat. Coba muat ulang halaman.</p>}<h2 className="admin-section-title">Menu Pengelolaan</h2><div className="admin-menu-grid">{cards.map(({title,value,description,action,to,Icon,color})=><Link className="admin-menu-card" to={to} key={title}><span className={`admin-icon ${color}`}><Icon size={20}/></span><h3>{title}</h3>{value&&<strong className="admin-menu-value">{value}</strong>}<p>{description}</p><span className="admin-card-link">{action} →</span></Link>)}</div>
  <div className="admin-dashboard-footer"><Users size={16}/> Kelola perjalanan akademik bersama Campus Companion.</div>
 </div>;
}
