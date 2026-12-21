import { useEffect, useId, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { KeyRound, ArrowLeft, GraduationCap, Presentation, Eye, EyeOff, ShieldCheck } from 'lucide-react';
import { pocketbaseClient as pb } from '@/lib/pocketbase-client';
import { persistSession } from '@/lib/remember-session';
import { StudentPasswordReset } from '@/components/campus/student-password-reset';
import { PROGRAM_STUDI } from '@/lib/program-studi';
import { isValidAngkatan, angkatanValidationMessage } from '@/lib/student-academic-validation';

type LoginRole = 'mahasiswa' | 'dosen';

function LoginPanel({
	role,
	setRole,
	remember,
	setRemember,
	busy,
	locked,
	remaining,
	error,
	message,
	registered,
	onLogin,
	onForgot,
	onRegister,
	identifier,
	setIdentifier,
}: {
	role: LoginRole;
	identifier: string;
  setIdentifier: (value: string) => void;
	setRole: (role: LoginRole) => void;
	remember: boolean;
	setRemember: (v: boolean) => void;
	busy: boolean;
	locked: boolean;
	remaining: number;
	error: string;
	message: string;
	registered: boolean;
	onLogin: (event: FormEvent<HTMLFormElement>) => void;
	onForgot: () => void;
	onRegister: () => void;
}) {
	const [showPassword, setShowPassword] = useState(false);
	const id = useId();
	const identifierLabel = role === 'mahasiswa' ? 'NIM' : 'NIDN';
	return (
		<main className="auth-layout login-layout">
			<section className="auth-story">
				<div className="auth-brand"><span className="auth-brand-icon"><span /></span><strong>Campus<br />Companion</strong></div>
				<div className="auth-story-copy"><div className="auth-story-eyebrow">YOUR CAMPUS JOURNEY STARTS HERE</div><h1>Small steps today,<br />big dreams tomorrow.</h1><p>Temukan peluang belajar, kembangkan skill,<br className="auth-break" /> dan raih karier impianmu.</p></div>
				<div className="auth-landscape" aria-hidden="true"><span className="auth-sun" /><span className="auth-mountain back" /><span className="auth-mountain front" /><span className="auth-flag" /></div>
			</section>
			<section className="auth-card login-card" aria-label="Formulir masuk">
				<div className="auth-card-inner">
					<div className="eyebrow">WELCOME BACK</div>
					<h2>Masuk ke akunmu</h2>
					<p>{role === 'mahasiswa' ? 'Masuk dengan NIM dan kata sandi kampus Anda.' : 'Masuk dengan NIDN dan kata sandi dosen Anda.'}</p>
					<div className="login-role-selector" role="group" aria-label="Pilih peran">
						<button type="button" className={role === 'mahasiswa' ? 'selected' : ''} aria-pressed={role === 'mahasiswa'} onClick={() => setRole('mahasiswa')}><GraduationCap size={15} /> Mahasiswa</button>
						<button type="button" className={role === 'dosen' ? 'selected' : ''} aria-pressed={role === 'dosen'} onClick={() => setRole('dosen')}><Presentation size={15} /> Dosen</button>
					</div>
					<form onSubmit={onLogin}>
						<label htmlFor={`${id}-identifier`}>{identifierLabel}</label>
						<input id={`${id}-identifier`} name="identifier" required autoComplete="username" placeholder={role === 'mahasiswa' ? 'Masukkan NIM' : 'Masukkan NIDN'} value={identifier} onChange={(e) => setIdentifier(e.target.value)} />
						<label htmlFor={`${id}-password`}>Password</label>
						<div className="login-password"><input id={`${id}-password`} name="password" type={showPassword ? 'text' : 'password'} required autoComplete="current-password" placeholder="Masukkan password" /><button type="button" aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'} onClick={() => setShowPassword(!showPassword)}>{showPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button></div>
						<div className="login-options">
							<label className="checkbox-label">
								<input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} /> Ingat saya di perangkat ini
							</label>
							<button className="text-button" type="button" onClick={onForgot}>Lupa password?</button>
						</div>
						{registered && <p className="success" role="status">Akun Anda telah terdaftar. Silakan masuk.</p>}
						{error && <p className="error" role="alert">{error}</p>}
						{message && <p className="success" role="status">{message}</p>}
						<button className="button primary login-submit" type="submit" disabled={busy || locked}>{locked ? `Tunggu ${remaining} detik` : busy ? 'Memproses…' : <>Masuk sebagai {role === 'mahasiswa' ? 'Mahasiswa' : 'Dosen'} <span aria-hidden="true">→</span></>}</button>
					</form>
					{role === 'mahasiswa' && (
  				<div className="signin-note"> Belum punya akun?{' '} <button
      className="text-button"
      type="button"
      onClick={onRegister}
    >
      Daftar di sini
    </button>
  </div>
)}
					{role === 'mahasiswa' && <p className="login-role-note">Akun Admin dikelola oleh administrator yang berwenang.</p>}
{role === 'mahasiswa' && (
  <p className="login-admin-note">
    <Link to="/admin">
      <ShieldCheck size={12} /> Login Admin
    </Link>
  </p>
)}
				</div>
			</section>
		</main>
	);
}

type Mode = 'login' | 'register' | 'otp' | 'reset' | 'dosen-reset';

const CAMPUS_DOMAIN = '@uhamka.ac.id';
const MAX_ATTEMPTS = 5;
const LOCK_SECONDS = 60;

export function AuthForm() {
	const [params] = useSearchParams();
	const [mode, setMode] = useState<Mode>('login');
	const [showNewPassword, setShowNewPassword] = useState(false);
	const [showConfirm, setShowConfirm] = useState(false);
	const [role, setRole] = useState<LoginRole>(params.get('role') === 'dosen' ? 'dosen' : 'mahasiswa');
	const [busy, setBusy] = useState(false);
	const [message, setMessage] = useState('');
	const [error, setError] = useState('');
	const [remember, setRemember] = useState(true);
	const [otpId, setOtpId] = useState('');
	const [registeredEmail, setRegisteredEmail] = useState('');
	const [identifier, setIdentifier] = useState('');
	const [attempts, setAttempts] = useState(0);
	const [lockedUntil, setLockedUntil] = useState(0);
	const [now, setNow] = useState(0);
	// Dosen recovery state
	const [dosenOtpId, setDosenOtpId] = useState('');
	const [dosenMaskedEmail, setDosenMaskedEmail] = useState('');
	const navigate = useNavigate();
	
	useEffect(() => {
		const saved = localStorage.getItem(`cc_saved_${role}`);
		setIdentifier(saved || '');
	}, [role]);

	useEffect(() => {
		if (!lockedUntil) return;
		if (now >= lockedUntil) {
			setAttempts(0);
			setLockedUntil(0);
			return;
		}
		const t = setTimeout(() => setNow(Date.now()), 1000);
		return () => clearTimeout(t);
	}, [lockedUntil, now]);
	const locked = lockedUntil > now;
	const remaining = Math.max(0, Math.ceil((lockedUntil - now) / 1000));

	async function onLogin(e: React.FormEvent<HTMLFormElement>) {
		e.preventDefault();
		if (locked) return;
		setBusy(true);
		setMessage('');
		setError('');
		const d = new FormData(e.currentTarget);
		const identifier = String(d.get('identifier') || '').trim();
		const password = String(d.get('password'));
		let invalidCredentials = false;
		if (!identifier) {
			setError(`Masukkan ${role === 'mahasiswa' ? 'NIM' : 'NIDN'} Anda.`);
			setBusy(false);
			return;
		}
		try {
			const res = await fetch('/api/auth/login', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ identifier, password, role }),
			});
			invalidCredentials = res.status === 401;
			const data = await res.json();
			if (res.status === 403 && data.unverified && data.email) {
				// Correct password but the account was never activated: resume the OTP step.
				const otp = await pb.collection('users').requestOTP(data.email);
				setOtpId(otp.otpId);
				setRegisteredEmail(data.email);
				setMode('otp');
				setMessage(data.error);
				return;
			}
			if (!res.ok) {
				throw new Error(data.error || data.message || 'Login gagal.');
			}
			pb.authStore.save(data.token, data.record);
			if (remember) {
				localStorage.setItem(`cc_saved_${role}`, identifier);
			} else {
				localStorage.removeItem(`cc_saved_${role}`);
			}

			persistSession(remember);
			navigate('/?tab=dashboard', { replace: true });
		} catch (err) {
			const base = err instanceof Error ? err.message : 'Login gagal.';
			if (invalidCredentials) {
				const next = attempts + 1;
				setAttempts(next);
				if (next >= MAX_ATTEMPTS) {
					const currentTime = Date.now();
					setNow(currentTime);
					setLockedUntil(currentTime + LOCK_SECONDS * 1000);
					setError(`Terlalu banyak percobaan gagal. Tunggu ${LOCK_SECONDS} detik sebelum mencoba lagi.`);
				} else {
					setError(`${base} Sisa percobaan: ${MAX_ATTEMPTS - next}.`);
				}
			} else {
				setError(base);
			}
		} finally {
			setBusy(false);
		}
	}

	async function onRegister(e: React.FormEvent<HTMLFormElement>) {
		e.preventDefault();
		setBusy(true);
		setMessage('');
		setError('');
		const d = new FormData(e.currentTarget);
		const email = String(d.get('email') || '').toLowerCase().trim();
		const password = String(d.get('password'));
		const passwordConfirm = String(d.get('passwordConfirm'));
		if (!email.endsWith(CAMPUS_DOMAIN)) {
			setError('Pendaftaran hanya tersedia untuk email kampus @uhamka.ac.id.');
			setBusy(false);
			return;
		}
		if (!PROGRAM_STUDI.includes(String(d.get('program_studi') || '') as (typeof PROGRAM_STUDI)[number])) {
			setError('Pilih program studi terlebih dahulu.');
			setBusy(false);
			return;
		}
		if (!isValidAngkatan(String(d.get('angkatan') || ''))) {
			setError(angkatanValidationMessage());
			setBusy(false);
			return;
		}
		if (password.length < 8 || !/[a-zA-Z]/.test(password) || !/[0-9]/.test(password)) {
			setError('Kata sandi minimal 8 karakter dengan setidaknya satu huruf dan satu angka.');
			setBusy(false);
			return;
		}
		if (password !== passwordConfirm) {
			setError('Konfirmasi kata sandi tidak cocok.');
			setBusy(false);
			return;
		}
		try {
			await pb.collection('users').create({
				email,
				password,
				passwordConfirm: password,
				name: String(d.get('name') || ''),
				nim: String(d.get('nim') || ''),
				angkatan: String(d.get('angkatan') || ''),
				program_studi: String(d.get('program_studi') || ''),
				role: 'mahasiswa',
			});
		} catch (err) {
			// Messages thrown by our hooks (e.g. "NIM sudah terdaftar") have no field errors;
			// PocketBase's own field errors are English, so fall back to the Indonesian text.
			const pbError = err as { response?: { message?: string; data?: Record<string, unknown> } };
			const hasFieldErrors = Object.keys(pbError.response?.data || {}).length > 0;
			setError(!hasFieldErrors && pbError.response?.message ? pbError.response.message : 'Pendaftaran gagal. Email mungkin sudah terdaftar atau data tidak valid.');
			setBusy(false);
			return;
		}
		// The account now exists; a failed OTP send must not look like a failed signup.
		setRegisteredEmail(email);
		setMode('otp');
		try {
			const res = await pb.collection('users').requestOTP(email);
			setOtpId(res.otpId);
			setMessage('Kode OTP telah dikirim ke email kampus Anda.');
		} catch {
			setError('Akun dibuat, tetapi kode OTP gagal dikirim. Tekan "Kirim ulang kode OTP".');
		} finally {
			setBusy(false);
		}
	}

	async function onOtp(e: React.FormEvent<HTMLFormElement>) {
		e.preventDefault();
		setBusy(true);
		setMessage('');
		setError('');
		const d = new FormData(e.currentTarget);
		const code = String(d.get('code') || '').trim();
		try {
			await pb.collection('users').authWithOTP(otpId, code);
			pb.authStore.clear();
			setMode('login');
			setMessage('Akun berhasil diaktifkan. Silakan masuk dengan NIM dan kata sandi Anda.');
			setOtpId('');
		} catch {
			setError('Kode OTP salah atau sudah kedaluwarsa. Periksa kembali kode di email Anda.');
		} finally {
			setBusy(false);
		}
	}

	async function onDosenResetRequest(e: React.FormEvent<HTMLFormElement>) {
		e.preventDefault();
		setBusy(true);
		setMessage('');
		setError('');
		const d = new FormData(e.currentTarget);
		const nidn = String(d.get('nidn') || '').trim();
		try {
			const res = await fetch('/api/auth/dosen-reset', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ intent: 'request', nidn }),
			});
			const data = await res.json();
			if (!res.ok) {
				throw new Error(data.error || data.message || 'Permintaan gagal.');
			}
			setDosenOtpId(data.otpId);
			setDosenMaskedEmail(data.maskedEmail);
			setMessage(`Kode OTP telah dikirim ke ${data.maskedEmail}.`);
		} catch (err) {
			setError(err instanceof Error ? err.message : 'Permintaan gagal.');
		} finally {
			setBusy(false);
		}
	}

	async function onDosenResetVerify(e: React.FormEvent<HTMLFormElement>) {
		e.preventDefault();
		setBusy(true);
		setMessage('');
		setError('');
		const d = new FormData(e.currentTarget);
		const code = String(d.get('code') || '').trim();
		const newPassword = String(d.get('newPassword'));
		const passwordConfirm = String(d.get('passwordConfirm'));
		if (newPassword.length < 8 || !/[a-zA-Z]/.test(newPassword) || !/[0-9]/.test(newPassword)) {
			setError('Kata sandi baru minimal 8 karakter dan harus berisi setidaknya satu huruf dan satu angka.');
			setBusy(false);
			return;
		}
		if (newPassword !== passwordConfirm) {
			setError('Konfirmasi kata sandi tidak cocok.');
			setBusy(false);
			return;
		}
		try {
			const res = await fetch('/api/auth/dosen-reset', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ intent: 'verify', otpId: dosenOtpId, code, newPassword }),
			});
			const data = await res.json();
			if (!res.ok) {
				if (res.status >= 500) {
					throw new Error('Kata sandi Dosen belum berhasil diperbarui. Minta kode OTP baru dan coba lagi; jika tetap gagal, hubungi Admin.');
				}
				throw new Error(data.error || data.message || 'Verifikasi gagal.');
			}
			setDosenOtpId('');
			setDosenMaskedEmail('');
			setMode('login');
			setMessage('Kata sandi berhasil diubah. Silakan masuk dengan NIDN dan kata sandi baru.');
			// Redirect otomatis ke halaman Login Dosen setelah pesan sukses tampil ~2 detik.
			// Hanya berlaku untuk alur reset password Dosen; alur Mahasiswa tidak tersentuh.
			setTimeout(() => {
				setMessage('');
				navigate('/login', { replace: true });
			}, 2000);
		} catch (err) {
			setError(err instanceof Error ? err.message : 'Verifikasi gagal.');
		} finally {
			setBusy(false);
		}
	}

	const showRegisteredNote = params.get('registered') === '1' && mode === 'login';

	if (mode === 'reset') return <StudentPasswordReset onBack={() => { setMode('login'); setRole('mahasiswa'); setMessage(''); setError(''); }} />;

	if (mode === 'login') return (
		<LoginPanel
			role={role}
			identifier={identifier}
			setIdentifier={setIdentifier}
			setRole={(nextRole) => { setRole(nextRole); setError(''); setMessage(''); }}
			remember={remember}
			setRemember={setRemember}
			busy={busy}
			locked={locked}
			remaining={remaining}
			error={error}
			message={message}
			registered={showRegisteredNote}
			onLogin={onLogin}
			onForgot={() => { setMode(role === 'mahasiswa' ? 'reset' : 'dosen-reset'); setMessage(''); setError(''); setDosenOtpId(''); setDosenMaskedEmail(''); }}
			onRegister={() => { setMode('register'); setMessage(''); setError(''); }}
		/>
	);

	return (
		<div className="auth-layout">
			<section className="auth-story">
				<div className="auth-brand"><span className="auth-brand-icon"><span /></span><strong>Campus<br />Companion</strong></div>
				<div className="auth-story-copy"><div className="auth-story-eyebrow">YOUR CAMPUS JOURNEY STARTS HERE</div><h1>Small steps today,<br />big dreams tomorrow.</h1><p>Temukan peluang belajar, kembangkan skill,<br className="auth-break" /> dan raih karier impianmu.</p></div>
				<div className="auth-landscape" aria-hidden="true"><span className="auth-sun" /><span className="auth-mountain back" /><span className="auth-mountain front" /><span className="auth-flag" /></div>
			</section>
			<section className="auth-card">
				<div className="auth-card-inner">
				<div className="eyebrow">CAMPUS COMPANION</div>

				{mode === 'register' && (
					<>
						<h2>Daftar akun mahasiswa</h2>
						<p>Pendaftaran mandiri hanya untuk Mahasiswa dengan email resmi kampus (@uhamka.ac.id).</p>
						<form onSubmit={onRegister}>
							<label>
								Nama lengkap
								<input name="name" required placeholder="Nama mahasiswa" />
							</label>
							<div className="auth-field-row">
								<label>
									NIM
									<input name="nim" required placeholder="NIM" />
								</label>
								<label>
									Program studi
									<select name="program_studi" required defaultValue="">
										<option value="" disabled>Pilih program studi</option>
										{PROGRAM_STUDI.map(prodi => <option key={prodi} value={prodi}>{prodi}</option>)}
									</select>
								</label>
							</div>
							<div className="auth-field-row">
								<label>
									Angkatan
									<input name="angkatan" required inputMode="numeric" maxLength={4} pattern="[0-9]{4}" title="Angkatan harus tepat 4 angka, dari 2000 sampai tahun depan." placeholder="Contoh: 2023" />
								</label>
								<label>
									Email kampus
									<input name="email" type="email" required placeholder="nama@uhamka.ac.id" />
								</label>
							</div>
							<label>
								Kata sandi
									<div className="password-field"><input name="password" type={showNewPassword ? 'text' : 'password'} required minLength={8} pattern="(?=.*[a-zA-Z])(?=.*[0-9]).{8,}" title="Minimal 8 karakter dengan setidaknya satu huruf dan satu angka." autoComplete="new-password" placeholder="Minimal 8 karakter, huruf & angka" /><button type="button" aria-label={showNewPassword ? 'Sembunyikan password' : 'Tampilkan password'} onClick={() => setShowNewPassword(!showNewPassword)}>{showNewPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button></div>
							</label>
							<label>
								Konfirmasi kata sandi
									<div className="password-field"><input name="passwordConfirm" type={showConfirm ? 'text' : 'password'} required minLength={8} pattern="(?=.*[a-zA-Z])(?=.*[0-9]).{8,}" title="Minimal 8 karakter dengan setidaknya satu huruf dan satu angka." autoComplete="new-password" /><button type="button" aria-label={showConfirm ? 'Sembunyikan password' : 'Tampilkan password'} onClick={() => setShowConfirm(!showConfirm)}>{showConfirm ? <EyeOff size={17} /> : <Eye size={17} />}</button></div>
							</label>
							<button className="button primary" disabled={busy}>
								{busy ? 'Memproses…' : 'Daftar & kirim kode OTP'}
							</button>
							{error && <p className="error" role="alert">{error}</p>}
							{message && <p role="status">{message}</p>}
						</form>
						<button className="text-button" onClick={() => { setMode('login'); setMessage(''); setError(''); }}>
							<ArrowLeft size={15} /> Kembali ke masuk
						</button>
					</>
				)}

				{mode === 'otp' && (
					<>
						<h2>Aktivasi akun</h2>
						<p>
							Masukkan kode OTP yang dikirim ke <strong>{registeredEmail}</strong>. Kode berlaku 5 menit dan hanya dapat digunakan satu kali.
						</p>
						<form onSubmit={onOtp}>
							<label>
								Kode OTP
								<input name="code" required inputMode="numeric" pattern="[0-9]{6}" maxLength={6} placeholder="6 digit" className="otp-input" />
							</label>
							<button className="button primary" disabled={busy}>
								{busy ? 'Memverifikasi…' : 'Aktifkan akun'}
							</button>
							{error && <p className="error" role="alert">{error}</p>}
							{message && <p role="status">{message}</p>}
						</form>
						<button
							className="text-button"
							onClick={async () => {
								try {
									const res = await pb.collection('users').requestOTP(registeredEmail);
									setOtpId(res.otpId);
									setError('');
									setMessage('Kode OTP baru telah dikirim.');
								} catch {
									setError('Pengiriman ulang gagal. Coba lagi nanti.');
								}
							}}
						>
							<KeyRound size={15} /> Kirim ulang kode OTP
						</button>
						<button className="text-button" onClick={() => { setMode('login'); setMessage(''); setError(''); setOtpId(''); }}>
							<ArrowLeft size={15} /> Kembali ke masuk
						</button>
					</>
				)}

				{mode === 'dosen-reset' && (
					<>
						<h2>Lupa password Dosen</h2>
						{!dosenOtpId ? (
							<>
								<p>Masukkan NIDN Anda. Sistem akan mencari email kampus dosen dan mengirim kode OTP ke alamat tersebut.</p>
								<form onSubmit={onDosenResetRequest}>
									<label>
										NIDN
										<input name="nidn" required placeholder="Masukkan NIDN" />
									</label>
									<button className="button primary" disabled={busy}>
										{busy ? 'Memproses…' : 'Kirim kode OTP'}
									</button>
									{error && <p className="error" role="alert">{error}</p>}
									{message && <p role="status">{message}</p>}
								</form>
							</>
						) : (
							<>
								<p>Kode OTP telah dikirim ke <strong>{dosenMaskedEmail}</strong> (alamat disamarkan untuk menjaga privasi). Masukkan kode dan buat kata sandi baru.</p>
								<form onSubmit={onDosenResetVerify}>
									<label>
										Kode OTP
										<input name="code" required inputMode="numeric" pattern="[0-9]{6}" maxLength={6} placeholder="6 digit" className="otp-input" />
									</label>
									<label>
										Kata sandi baru
										<div className="password-field"><input name="newPassword" type={showNewPassword ? 'text' : 'password'} required minLength={8} pattern="(?=.*[a-zA-Z])(?=.*[0-9]).{8,}" title="Minimal 8 karakter dengan setidaknya satu huruf dan satu angka." autoComplete="new-password" placeholder="Minimal 8 karakter, huruf & angka" /><button type="button" aria-label={showNewPassword ? 'Sembunyikan password' : 'Tampilkan password'} onClick={() => setShowNewPassword(!showNewPassword)}>{showNewPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button></div>
									</label>
									<label>
										Konfirmasi kata sandi baru
										<input name="passwordConfirm" type="password" required minLength={8} autoComplete="new-password" />
									</label>
									<button className="button primary" disabled={busy}>
										{busy ? 'Memproses…' : 'Verifikasi & ubah kata sandi'}
									</button>
									{error && <p className="error" role="alert">{error}</p>}
									{message && <p role="status">{message}</p>}
								</form>
							</>
						)}
						<div className="role-info">
							<strong>Email tidak dapat diakses?</strong><br />
							Jika email kampus Anda tidak dapat dibuka, hubungi <strong>Admin</strong> untuk bantuan pemulihan akun. Admin dapat mengatur ulang kredensial akun Anda.
						</div>
						<button className="text-button" onClick={() => { setMode('login'); setMessage(''); setError(''); setDosenOtpId(''); setDosenMaskedEmail(''); }}>
							<ArrowLeft size={15} /> Kembali ke masuk
						</button>
					</>
				)}
				</div>
			</section>
		</div>
	);
}