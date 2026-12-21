import { useState } from 'react';
import type { FormEvent } from 'react';
import { redirect, useNavigate } from 'react-router';
import { ShieldCheck, Eye, EyeOff, ArrowRight } from 'lucide-react';
import type { Route } from './+types/admin';
import { seo } from '@/lib/seo';
import { pocketbaseClient as pb } from '@/lib/pocketbase-client';
import { persistSession } from '@/lib/remember-session';

export function clientLoader() {
	if (pb.authStore.isValid && pb.authStore.record?.role === 'admin') {
		throw redirect('/?tab=dashboard');
	}
	return null;
}
clientLoader.hydrate = true as const;

export function HydrateFallback() {
	return <div className="auth-loading" aria-label="Memuat halaman" />;
}

export function meta({ matches, location }: Route.MetaArgs) {
	return seo(
		{ matches, location },
		{
			title: 'Login Admin — Campus Companion',
			description: 'Akses masuk aman khusus Admin Campus Companion.',
			noindex: true,
		},
	);
}

export default function AdminLogin() {
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState('');
	const [showPassword, setShowPassword] = useState(false);
	const [remember, setRemember] = useState(true);
	const navigate = useNavigate();

	async function onSubmit(e: FormEvent<HTMLFormElement>) {
		e.preventDefault();
		setBusy(true);
		setError('');
		const d = new FormData(e.currentTarget);
		const email = String(d.get('email') || '').trim();
		const password = String(d.get('password'));
		try {
			const res = await fetch('/api/auth/admin-login', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ email, password }),
			});
			const data = await res.json();
			if (!res.ok) {
				throw new Error(data.error || data.message || 'Login gagal.');
			}
			pb.authStore.save(data.token, data.record);
			persistSession(remember);
			navigate('/?tab=dashboard', { replace: true });
		} catch (err) {
			setError(err instanceof Error ? err.message : 'Login gagal.');
		} finally {
			setBusy(false);
		}
	}

	return (
		<main className="auth-layout login-layout">
			<section className="auth-story">
				<div className="auth-brand">
					<span className="auth-brand-icon"><span /></span>
					<strong>Campus<br />Companion</strong>
				</div>
				<div className="auth-story-copy">
					<div className="auth-story-eyebrow">ADMIN ACCESS</div>
					<h1>Kelola perjalanan<br />akademik.</h1>
					<p>Akses masuk khusus Admin. Peran ini hanya diberikan oleh administrator yang berwenang dan tidak tersedia sebagai pilihan registrasi umum.</p>
				</div>
				<div className="auth-landscape" aria-hidden="true">
					<span className="auth-sun" />
					<span className="auth-mountain back" />
					<span className="auth-mountain front" />
					<span className="auth-flag" />
				</div>
			</section>
			<section className="auth-card login-card" aria-label="Formulir masuk Admin">
				<div className="auth-card-inner">
					<div className="eyebrow">SECURE ADMIN LOGIN</div>
					<h2>Masuk Admin</h2>
					<p>Masuk dengan email dan kata sandi akun Admin Anda.</p>
					<form onSubmit={onSubmit}>
						<label>Email admin</label>
						<input name="email" type="email" required autoComplete="username" placeholder="admin@uhamka.ac.id" />
						<label>Password</label>
						<div className="login-password">
							<input
								name="password"
								type={showPassword ? 'text' : 'password'}
								required
								autoComplete="current-password"
								placeholder="Masukkan password"
							/>
							<button
								type="button"
								aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
								onClick={() => setShowPassword(!showPassword)}
							>
								{showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
							</button>
						</div>
						<div className="login-options">
							<label className="checkbox-label">
								<input
									type="checkbox"
									checked={remember}
									onChange={(e) => setRemember(e.target.checked)}
								/>{' '}
								Ingat saya di perangkat ini
							</label>
						</div>
						{error && <p className="error" role="alert">{error}</p>}
						<button className="button primary login-submit" type="submit" disabled={busy}>
							<ShieldCheck size={16} /> {busy ? 'Memproses…' : 'Masuk sebagai Admin'}{' '}
							<span aria-hidden="true">→</span>
						</button>
					</form>
					<div className="signin-note">
						Bukan admin? <a className="text-button" href="/login">Kembali ke masuk</a>
					</div>
				</div>
			</section>
		</main>
	);
}