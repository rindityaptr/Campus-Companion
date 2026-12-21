import { useSearchParams } from 'react-router';
import { useAuth } from '@/hooks/use-auth';
import { usePocketbaseRecords } from '@/hooks/use-pocketbase-records';
import { Dashboard } from '@/components/campus/dashboard';
import { Roadmap } from '@/components/campus/roadmap';
import { Advisor } from '@/components/campus/advisor';
import { Community } from '@/components/campus/community';
import { Management } from '@/components/campus/management';
import { Profile } from '@/components/campus/profile';
import { AdminDashboard } from '@/components/campus/admin-dashboard';
import { AdminRoadmap } from '@/components/campus/admin-roadmap';
import { AdminStudents } from '@/components/campus/admin-students';
import { AdminReports } from '@/components/campus/admin-reports';
import { AdminPa } from '@/components/campus/admin-pa';
import { AdminModeration } from '@/components/campus/admin-moderation';
import { AdminKnowledge } from '@/components/campus/admin-knowledge';
import { AdminSettings } from '@/components/campus/admin-settings';
import { AdminAi } from '@/components/campus/admin-ai';
import '@/components/campus/admin-management.css';
import type { RecordModel } from 'pocketbase';
const starter = [['Penyelesaian 144 SKS','Akademik'],['Sertifikat Bahasa Inggris','Kompetensi'],['Magang / Praktik Kerja','Pengalaman'],['Kegiatan Kemahasiswaan','Pengembangan diri'],['Tugas Akhir & Sidang','Akademik'],['Bebas Administrasi','Administrasi']].map(([title,category],i)=>({id:String(i),collectionId:'preview',collectionName:'requirements',title,category,deadline:'30 Juni 2027'} as RecordModel));
const ALLOWED_TABS: Record<string, string[]> = {
 mahasiswa: ['dashboard','roadmap','advisor','community','notifications','profile'],
  dosen: ['dashboard', 'students', 'roadmap', 'advisor', 'community', 'notifications', 'profile'],
 admin: ['dashboard','manage','students','student-accounts','reports','settings','lecturers','knowledge','ai-admin','community','notifications'],
};
export function Workspace() {
  const { user, isAuthed } = useAuth(); const [params] = useSearchParams(); const requested = params.get('tab') || 'dashboard'; const role=user?.role||'mahasiswa';// Clamp the tab to this role's allowed set so a user cannot reach another
 // role's pages by editing the URL. Data is also protected server-side by the
 // PocketBase collection access rules.
  const tab = isAuthed &&
    (ALLOWED_TABS[role] || []).indexOf(requested) === -1 ? 'dashboard'
    : requested; const requirements=usePocketbaseRecords('requirements',{enabled:isAuthed,sort:'order',realtime:true});const evidence=usePocketbaseRecords('evidence',{enabled:isAuthed,realtime:true,expand:'owner,requirement'});const students=usePocketbaseRecords('users',{enabled:isAuthed});const knowledge=usePocketbaseRecords('knowledge',{enabled:isAuthed&&tab==='advisor',realtime:true});const reload=()=>{void evidence.reload();void requirements.reload();void students.reload();};const req=isAuthed?requirements.records:starter;
 const admin = role === 'admin';
 return <div className={tab==='dashboard'?'dashboard-view':undefined}>{isAuthed&&!admin&&Boolean(requirements.error||evidence.error)&&<p className="error">Data akademik belum dapat dimuat. Silakan coba lagi.</p>}{admin&&tab==='dashboard'?<AdminDashboard user={user} requirements={req} evidence={evidence.records} students={students.records} loading={students.isLoading||requirements.isLoading||evidence.isLoading} error={Boolean(students.error||requirements.error||evidence.error)}/>:admin&&tab==='manage'?<AdminRoadmap requirements={req} loading={requirements.isLoading} error={Boolean(requirements.error)} reload={reload}/>:admin&&tab==='students'?<AdminStudents students={students.records} requirements={req} evidence={evidence.records} loading={students.isLoading||requirements.isLoading||evidence.isLoading} error={Boolean(students.error||requirements.error||evidence.error)} reload={reload}/>:admin&&tab==='reports'?<AdminReports students={students.records} requirements={req} evidence={evidence.records} loading={students.isLoading||requirements.isLoading||evidence.isLoading} error={Boolean(students.error||requirements.error||evidence.error)}/>:admin&&tab==='lecturers'?<AdminPa students={students.records} evidence={evidence.records} loading={students.isLoading||evidence.isLoading} error={Boolean(students.error||evidence.error)} reload={reload}/>:admin&&tab==='community'?<AdminModeration/>:admin&&tab==='knowledge'?<AdminKnowledge/>:admin&&tab==='ai-admin'?<AdminAi accounts={students.records} accountsLoading={students.isLoading} accountsError={Boolean(students.error)} reloadAccounts={students.reload}/>:admin&&tab==='settings'?<AdminSettings/>:tab==='dashboard'?<Dashboard user={user} requirements={req} evidence={evidence.records} students={students.records}/>:tab==='roadmap'?<Roadmap user={user} requirements={req} evidence={evidence.records} students={students.records} loading={requirements.isLoading||evidence.isLoading} reload={reload}/>:tab==='advisor'?<Advisor user={user} requirements={req} evidence={evidence.records} knowledge={knowledge.records}/>:tab==='community'?<Community user={user}/>:tab==='profile'?<Profile user={user} requirements={req} evidence={evidence.records} loading={requirements.isLoading||evidence.isLoading} academicError={Boolean(requirements.error||evidence.error)}/>:<Management tab={tab==='settings'?'manage':tab==='student-accounts'?'students':tab}
  user={user} requirements={req} evidence={evidence.records} students={students.records} loading={students.isLoading || requirements.isLoading || evidence.isLoading} reload={reload} />}</div>;
}
