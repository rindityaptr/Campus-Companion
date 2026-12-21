import type { Route } from './+types/login';
import { seo } from '@/lib/seo';
import { AuthForm } from '@/components/campus/auth-form';
import { redirect } from 'react-router';
import { pocketbaseClient as pb } from '@/lib/pocketbase-client';

export function clientLoader() {
 if (pb.authStore.isValid && pb.authStore.record) throw redirect('/?tab=dashboard');
 return null;
}
clientLoader.hydrate = true as const;
export function HydrateFallback() { return <div className="auth-loading" aria-label="Memuat halaman" />; }
export function meta({matches,location}:Route.MetaArgs){return seo({matches,location},{title:'Masuk & Daftar — Campus Companion',description:'Masuk ke Campus Companion atau daftar akun mahasiswa baru dengan email kampus @uhamka.ac.id dan aktivasi OTP. Akun Dosen PA dan Admin dikelola oleh Admin.',noindex:true});}
export default function Login(){return <AuthForm/>;}
