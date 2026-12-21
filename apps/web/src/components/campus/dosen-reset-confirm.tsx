import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { ArrowLeft, Eye, EyeOff, ShieldCheck } from 'lucide-react';
import { pocketbaseClient as pb } from '@/lib/pocketbase-client';
import { clearRememberedSession } from '@/lib/remember-session';

/**
 * Password-reset confirmation page for Mahasiswa and Dosen.
 *
 * Reached from the reset link emailed to a user after `requestPasswordReset`
 * is triggered. The PocketBase hook `campus-password-reset.pb.js` rewrites the
 * reset email for Mahasiswa and Dosen so the link points here, carrying the
 * official PocketBase reset token (`?token=`) and the user's role (`?role=`).
 * The token is validated and the password is updated through PocketBase's
 * official `confirmPasswordReset` endpoint — no password is stored or handled
 * manually. On success the user is redirected to the role-specific login page
 * after a short delay. Admin accounts keep PocketBase's default reset page and
 * never reach this component.
 */
export function DosenResetConfirm() {
	const [params] = useSearchParams();
	const token = params.get('token') || '';
	const role = params.get('role') === 'mahasiswa' ? 'mahasiswa' : 'dosen';
	const roleLabel = role === 'mahasiswa' ? 'Mahasiswa' : 'Dosen';
	const loginHref = `/login?role=${role}`;
	const navigate = useNavigate();
	const [password, setPassword] = useState('');
	const [confirmPassword, setConfirmPassword] = useState('');
	const [showPassword, setShowPassword] = useState(false);
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState('');
	const [done, setDone] = useState(false);

	async function onSubmit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		setError('');
		if (!token) {
			setError('Token reset tidak ditemukan. Buka tautan terbaru dari email Anda atau hubungi Admin.');
			return;
		}
		if (password.length < 8 || !/[a-zA-Z]/.test(password) || !/[0-9]/.test(password)) {
			setError('Kata sandi baru minimal 8 karakter dengan setidaknya satu huruf dan satu angka.');
			return;
		}
		if (password !== confirmPassword) {
			setError('Konfirmasi kata sandi tidak cocok.');
			return;
		}
		setBusy(true);
		try {
			await pb.collection('users').confirmPasswordReset(token, password, confirmPassword);
			// Clear any active session (e.g. an Admin session open in the same
			// browser) so the /login route guard does not redirect to the
			// dashboard and the Dosen login form is shown instead.
			pb.authStore.clear();
			clearRememberedSession();
			setDone(true);
			setTimeout(() => navigate(loginHref, { replace: true }), 2000);
		} catch (err) {
			const pbErr = err as { response?: { message?: string } };
			setError(
				pbErr.response?.message ||
					'Token tidak valid atau sudah kedaluwarsa. Minta tautan reset baru melalui Admin.',
			);
		} finally {
			setBusy(false);
		}
	}

	return (
		<main className="auth-layout">
			<section className="auth-story">
				<div className="auth-brand"><span className="auth-brand-icon"><span /></span><strong>Campus<br />Companion</strong></div>
				<div className="auth-story-copy"><div className="auth-story-eyebrow">YOUR CAMPUS JOURNEY STARTS HERE</div><h1>Small steps today,<br />big dreams tomorrow.</h1><p>Temukan peluang belajar, kembangkan skill,<br className="auth-break" /> dan raih karier impianmu.</p></div>
				<div className="auth-landscape" aria-hidden="true"><span className="auth-sun" /><span className="auth-mountain back" /><span className="auth-mountain front" /><span className="auth-flag" /></div>
			</section>
			<section className="auth-card" aria-label={`Konfirmasi reset password ${roleLabel}`}>
				<div className="auth-card-inner">
					<div className="eyebrow">CAMPUS COMPANION</div>

					{!token ? (
						<>
							<h2>Tautan tidak valid</h2>
							<p className="error" role="alert">Token reset tidak ditemukan. Buka tautan terbaru dari email Anda atau hubungi Admin untuk meminta tautan baru.</p>
							<Link className="text-button" to={loginHref}><ArrowLeft size={15} /> Kembali ke login</Link>
						</>
					) : done ? (
						<>
							<h2>Kata sandi berhasil diubah</h2>
							<p role="status">Kata sandi {roleLabel} Anda berhasil diperbarui. Anda akan diarahkan ke halaman login…</p>
							<Link className="text-button" to={loginHref}><ShieldCheck size={15} /> Buka halaman login sekarang</Link>
						</>
					) : (
						<>
							<h2>Atur kata sandi baru</h2>
							<p>Buat kata sandi baru untuk akun {roleLabel} Anda. Kata sandi diverifikasi dan diperbarui melalui sistem keamanan PocketBase.</p>
							<form onSubmit={onSubmit}>
								<label htmlFor="dosen-reset-password">Kata sandi baru</label>
								<div className="password-field">
									<input
										id="dosen-reset-password"
										type={showPassword ? 'text' : 'password'}
										required
										minLength={8}
										pattern="(?=.*[a-zA-Z])(?=.*[0-9]).{8,}"
										title="Minimal 8 karakter dengan setidaknya satu huruf dan satu angka."
										autoComplete="new-password"
										placeholder="Minimal 8 karakter, huruf & angka"
										value={password}
										onChange={(e) => setPassword(e.target.value)}
									/>
									<button
										type="button"
										aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
										onClick={() => setShowPassword(!showPassword)}
									>
										{showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
									</button>
								</div>
								<label htmlFor="dosen-reset-confirm">Konfirmasi kata sandi baru</label>
								<div className="password-field">
									<input
										id="dosen-reset-confirm"
										type={showPassword ? 'text' : 'password'}
										required
										minLength={8}
										pattern="(?=.*[a-zA-Z])(?=.*[0-9]).{8,}"
										title="Minimal 8 karakter dengan setidaknya satu huruf dan satu angka."
										autoComplete="new-password"
										placeholder="Ulangi kata sandi baru"
										value={confirmPassword}
										onChange={(e) => setConfirmPassword(e.target.value)}
									/>
									<button
										type="button"
										aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
										onClick={() => setShowPassword(!showPassword)}
									>
										{showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
									</button>
								</div>
								{error && <p className="error" role="alert">{error}</p>}
								<button className="button primary" type="submit" disabled={busy}>
									{busy ? 'Memproses…' : <>Ubah kata sandi <span aria-hidden="true">→</span></>}
								</button>
							</form>
							<Link className="text-button" to={loginHref}><ArrowLeft size={15} /> Kembali ke login</Link>
						</>
					)}
				</div>
			</section>
		</main>
	);
}
