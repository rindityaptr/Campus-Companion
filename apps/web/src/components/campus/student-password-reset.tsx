import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { pocketbaseClient as pb } from '@/lib/pocketbase-client';

type Step = 'email' | 'verify' | 'success';

const RESEND_COOLDOWN = 60;

function maskEmail(email: string) {
	const [name, domain] = email.split('@');
	if (!name || !domain) return '***';
	return `${name.slice(0, 1)}${'*'.repeat(Math.max(3, name.length - 1))}@${domain}`;
}

export function StudentPasswordReset({ onBack }: { onBack: () => void }) {
	const [step, setStep] = useState<Step>('email');
	const [email, setEmail] = useState('');
	const [code, setCode] = useState('');
	const [newPassword, setNewPassword] = useState('');
	const [passwordConfirm, setPasswordConfirm] = useState('');
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState('');
	const [message, setMessage] = useState('');
	const [resendIn, setResendIn] = useState(0);

	useEffect(() => {
		if (resendIn <= 0) return;
		const t = setTimeout(() => setResendIn(resendIn - 1), 1000);
		return () => clearTimeout(t);
	}, [resendIn]);

	async function requestOtp(address: string) {
		setBusy(true);
		setError('');
		setMessage('');
		try {
			const res = await fetch('/api/auth/student-reset', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ intent: 'request', email: address }),
			});
			const data = await res.json();
			if (!res.ok) throw new Error(data.error || data.message || 'Gagal mengirim kode OTP.');
			setEmail(address);
			setStep('verify');
			setMessage('Kode OTP telah dikirim ke email kampus Anda.');
			setResendIn(RESEND_COOLDOWN);
		} catch (err) {
			setError(err instanceof Error ? err.message : 'Gagal mengirim kode OTP.');
		} finally {
			setBusy(false);
		}
	}

	function submitEmail(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		const normalized = email.trim().toLowerCase();
		if (!/^[^\s@]+@uhamka\.ac\.id$/.test(normalized)) {
			setError('Masukkan alamat email kampus @uhamka.ac.id yang valid.');
			return;
		}
		void requestOtp(normalized);
	}

	async function resendOtp() {
		if (resendIn > 0 || busy) return;
		await requestOtp(email);
	}

	async function submitVerify(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		setBusy(true);
		setError('');
		setMessage('');
		try {
			const res = await fetch('/api/auth/student-reset', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					intent: 'verify',
					email,
					code,
					newPassword,
					passwordConfirm,
				}),
			});
			const data = await res.json();
			if (!res.ok) throw new Error(data.error || data.message || 'Verifikasi gagal.');
			setStep('success');
			setMessage('Kata sandi berhasil diperbarui. Silakan masuk dengan kata sandi baru.');
			setCode('');
			setNewPassword('');
			setPasswordConfirm('');
		} catch (err) {
			setError(err instanceof Error ? err.message : 'Verifikasi gagal.');
		} finally {
			setBusy(false);
		}
	}

	return (
		<main className="auth-layout student-reset-layout">
			<section className="auth-story">
				<div className="auth-brand"><span className="auth-brand-icon"><span /></span><strong>Campus<br />Companion</strong></div>
				<div className="auth-story-copy"><div className="auth-story-eyebrow">YOUR CAMPUS JOURNEY STARTS HERE</div><h1>Small steps today,<br />big dreams tomorrow.</h1><p>Temukan peluang belajar, kembangkan skill,<br className="auth-break" /> dan raih karier impianmu.</p></div>
				<div className="auth-landscape" aria-hidden="true"><span className="auth-sun" /><span className="auth-mountain back" /><span className="auth-mountain front" /><span className="auth-flag" /></div>
				<div className="student-reset-story-footer">Belajar • Bertumbuh • Berkarya</div>
			</section>
			<section className="auth-card student-reset-card" aria-label="Reset password mahasiswa">
				<div className="auth-card-inner student-reset-inner">
					{step === 'email' && (
						<>
							<div className="eyebrow">RESET PASSWORD</div>
							<h2>Lupa password?</h2>
							<p>Masukkan email kampus yang terdaftar. Kami akan mengirimkan kode OTP 6 digit untuk mengatur ulang kata sandi.</p>
							<form onSubmit={submitEmail}>
								<label htmlFor="student-reset-email">Email kampus</label>
								<input id="student-reset-email" type="email" autoComplete="email" required placeholder="nama@uhamka.ac.id" value={email} onChange={(event) => setEmail(event.target.value)} />
								{error && <p className="error" role="alert">{error}</p>}
								<button className="student-reset-primary" type="submit" disabled={busy}>{busy ? 'Mengirim…' : 'Kirim kode OTP'} <span aria-hidden="true">→</span></button>
							</form>
							<div className="student-reset-links"><button type="button" onClick={onBack}>Kembali ke login</button></div>
						</>
					)}

					{step === 'verify' && (
						<>
							<div className="eyebrow">VERIFIKASI OTP</div>
							<h2>Masukkan kode OTP</h2>
							<p>Kode OTP telah dikirim ke <strong>{maskEmail(email)}</strong>. Masukkan kode 6 digit beserta kata sandi baru. Kode berlaku 10 menit dan hanya dapat digunakan satu kali.</p>
							<form onSubmit={submitVerify}>
								<label htmlFor="student-reset-code">Kode OTP</label>
								<input id="student-reset-code" name="code" required inputMode="numeric" pattern="[0-9]{6}" maxLength={6} placeholder="6 digit" className="otp-input" value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))} />
								<label htmlFor="student-reset-password">Kata sandi baru</label>
								<input id="student-reset-password" name="newPassword" type="password" required minLength={8} autoComplete="new-password" placeholder="Minimal 8 karakter, huruf & angka" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} />
								<label htmlFor="student-reset-confirm">Konfirmasi kata sandi baru</label>
								<input id="student-reset-confirm" name="passwordConfirm" type="password" required minLength={8} autoComplete="new-password" placeholder="Ulangi kata sandi baru" value={passwordConfirm} onChange={(event) => setPasswordConfirm(event.target.value)} />
								{message && <p className="student-reset-notice" role="status">{message}</p>}
								{error && <p className="error" role="alert">{error}</p>}
								<button className="student-reset-primary" type="submit" disabled={busy}>{busy ? 'Memproses…' : 'Verifikasi & ubah kata sandi'} <span aria-hidden="true">→</span></button>
							</form>
							<div className="student-reset-links">
								{resendIn > 0 ? (
									<span>Kirim ulang dalam {resendIn} detik</span>
								) : (
									<button type="button" onClick={() => void resendOtp()} disabled={busy}>Kirim ulang kode OTP</button>
								)}
								<span> · </span>
								<button type="button" onClick={() => { setStep('email'); setError(''); setMessage(''); setResendIn(0); }}>Ganti email</button>
							</div>
						</>
					)}

					{step === 'success' && (
						<>
							<div className="eyebrow">RESET PASSWORD</div>
							<h2>Kata sandi diperbarui</h2>
							<p>{message}</p>
							<div className="student-reset-instructions"><strong>Langkah selanjutnya</strong><p>Gunakan NIM dan kata sandi baru Anda untuk masuk ke Campus Companion.</p></div>
							<button className="student-reset-primary" type="button" onClick={onBack}>Kembali ke login <span aria-hidden="true">→</span></button>
						</>
					)}
				</div>
			</section>
		</main>
	);
}