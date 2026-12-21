import { randomInt } from 'node:crypto';
import { apiError, json, readJsonBody, withApi } from '@/lib/api.server';
import { pocketbaseAdmin } from '@/lib/pocketbase-client.server';
import { logger } from '@/lib/logger.server';

/**
 * Mahasiswa password recovery by campus email + 6-digit OTP.
 *
 *  - `request`: resolve the email to a mahasiswa account (superuser lookup),
 *    enforce a 60s resend cooldown, then create a `student_resets` record with a
 *    fresh 6-digit code expiring in 10 minutes. The `student-reset-otp.pb.js`
 *    hook delivers the code by email on create.
 *  - `verify`: check the latest unused, non-expired code for the email, enforce
 *    a maximum of 5 wrong attempts, set the new password through the superuser
 *    client (PocketBase hashes it), then mark the code used. Requests for the
 *    same email are serialized so a used record cannot verify again.
 *
 * All record access is superuser-only (the `student_resets` collection has all
 * rules `null`), so the code never leaves the server.
 */
const OTP_TTL_MS = 10 * 60 * 1000;
const MAX_ATTEMPTS = 5;
const RESEND_COOLDOWN_MS = 60 * 1000;

// This app has one server process. Hold the email's queue through both writes
// and always release it, including when password replacement fails.
const emailQueues = new Map<string, Promise<void>>();
// If persisting used fails after the password write, block replay in this
// process too. Successfully persisted codes need no in-memory entry.
const consumedCodes = new Set<string>();

async function serializeEmail<T>(email: string, operation: () => Promise<T>): Promise<T> {
	const previous = emailQueues.get(email) ?? Promise.resolve();
	let release!: () => void;
	const gate = new Promise<void>((resolve) => { release = resolve; });
	const tail = previous.then(() => gate);
	emailQueues.set(email, tail);
	await previous;
	try {
		return await operation();
	} finally {
		release();
		if (emailQueues.get(email) === tail) emailQueues.delete(email);
	}
}

type StudentReset = {
	id: string;
	email: string;
	code: string;
	expiresAt: string;
	attempts: number;
	used: boolean;
	created: string;
};

function isValidPassword(pw: string): boolean {
	return pw.length >= 8 && /[a-zA-Z]/.test(pw) && /[0-9]/.test(pw);
}

async function findMahasiswaByEmail(email: string): Promise<{ id: string; role: string } | null> {
	try {
		const result = await pocketbaseAdmin.listRecords<{ id: string; role: string }>('users', {
			filter: pocketbaseAdmin.filter('email = {:email}', { email }),
			perPage: 1,
		});
		return result.items[0] ?? null;
	} catch {
		return null;
	}
}

async function findLatestReset(email: string): Promise<StudentReset | null> {
	try {
		const result = await pocketbaseAdmin.listRecords<StudentReset>('student_resets', {
			filter: pocketbaseAdmin.filter('email = {:email}', { email }),
			sort: '-created',
			perPage: 1,
		});
		return result.items[0] ?? null;
	} catch {
		return null;
	}
}

export const action = withApi(async ({ request }) => {
	const body = await readJsonBody<{
		intent?: string;
		email?: string;
		code?: string;
		newPassword?: string;
		passwordConfirm?: string;
	}>(request);

	const email = (body.email || '').trim().toLowerCase();

	return serializeEmail(email, async () => {
	if (body.intent === 'request') {
		if (!email) return apiError(422, 'Email wajib diisi.');
		if (!/^[^\s@]+@uhamka\.ac\.id$/.test(email)) {
			return apiError(422, 'Masukkan alamat email kampus @uhamka.ac.id yang valid.');
		}

		const user = await findMahasiswaByEmail(email);
		if (!user || user.role !== 'mahasiswa') {
			return apiError(404, 'Email tidak ditemukan atau bukan akun mahasiswa.');
		}

		// Resend cooldown: reject if a code was issued for this email recently.
		const latest = await findLatestReset(email);
		if (latest) {
			const ageMs = Date.now() - new Date(latest.created).getTime();
			if (ageMs < RESEND_COOLDOWN_MS) {
				return apiError(429, 'Tunggu 60 detik sebelum meminta kode ulang.');
			}
		}

		const code = String(randomInt(100000, 1000000));
		const expiresAt = new Date(Date.now() + OTP_TTL_MS).toISOString();

		let emailFailureResponse: Response | undefined;
		try {
			await pocketbaseAdmin.send('/api/collections/student_resets/records', {
				method: 'POST',
				body: { email, code, expiresAt, attempts: 0, used: false },
				fetch: async (input: RequestInfo | URL, init?: RequestInit) => {
					const response = await fetch(input, init);
					if (response.status === 502) {
						const failure = await response.clone().json().catch(() => null);
						if (failure?.message === 'Email OTP gagal dikirim. Coba lagi.') {
							// Preserve the upstream 502; withApi forwards thrown Responses
							// rather than replacing them with its generic 500 response.
							emailFailureResponse = response.clone();
						}
					}
					return response;
				},
			});
		} catch (error) {
			if (emailFailureResponse) throw emailFailureResponse;
			if ((error as { status?: number }).status === 429) {
				return apiError(429, 'Tunggu 60 detik sebelum meminta kode OTP ulang untuk email ini.');
			}
			throw new Error('Gagal membuat kode OTP.', { cause: error });
		}

		return json({ ok: true });
	}

	if (body.intent === 'verify') {
		const code = (body.code || '').trim();
		const newPassword = body.newPassword || '';
		const passwordConfirm = body.passwordConfirm || '';

		if (!email) return apiError(422, 'Email wajib diisi.');
		if (!/^\d{6}$/.test(code)) return apiError(422, 'Kode OTP harus 6 digit angka.');
		if (!isValidPassword(newPassword)) {
			return apiError(422, 'Kata sandi minimal 8 karakter, mengandung huruf dan angka.');
		}
		if (newPassword !== passwordConfirm) {
			return apiError(422, 'Konfirmasi kata sandi tidak cocok.');
		}

		const record = await findLatestReset(email);
		if (!record) {
			return apiError(404, 'Kode OTP tidak ditemukan. Silakan minta kode baru.');
		}
		if (record.used || consumedCodes.has(record.id)) {
			return apiError(410, 'Kode OTP sudah digunakan. Silakan minta kode baru.');
		}
		if (Date.now() > new Date(record.expiresAt).getTime()) {
			return apiError(410, 'Kode OTP sudah kedaluwarsa. Silakan minta kode baru.');
		}
		if (record.attempts >= MAX_ATTEMPTS) {
			return apiError(429, 'Terlalu banyak percobaan salah. Silakan minta kode baru.');
		}

		if (record.code !== code) {
			const nextAttempts = record.attempts + 1;
			try {
				await pocketbaseAdmin.updateRecord('student_resets', record.id, { attempts: nextAttempts });
			} catch {
				/* best-effort */
			}
			const remaining = MAX_ATTEMPTS - nextAttempts;
			if (remaining <= 0) {
				return apiError(429, 'Terlalu banyak percobaan salah. Silakan minta kode baru.');
			}
			return apiError(401, `Kode OTP salah. Sisa percobaan: ${remaining}.`);
		}

		const user = await findMahasiswaByEmail(email);
		if (!user || user.role !== 'mahasiswa') {
			return apiError(404, 'Akun mahasiswa tidak ditemukan.');
		}

		try {
			await pocketbaseAdmin.updateRecord('users', user.id, {
				password: newPassword,
				passwordConfirm: newPassword,
				// Kode OTP reset dikirim ke email kampus, jadi akun sekaligus aktif.
				verified: true,
			});
		} catch (error) {
			throw new Error('Gagal memperbarui kata sandi. Coba lagi nanti.', { cause: error });
		}

		// Consume only after password replacement succeeds. Keep the queue locked
		// through this write and retain the replay guard if persistence fails.
		consumedCodes.add(record.id);
		try {
			await pocketbaseAdmin.updateRecord('student_resets', record.id, { used: true });
			consumedCodes.delete(record.id);
		} catch (error) {
			logger.error('Kata sandi berhasil diganti, tetapi penandaan kode reset sebagai terpakai gagal.', { resetId: record.id, error });
		}

		return json({ ok: true });
	}

	return apiError(422, 'Permintaan tidak valid.');
	});
});
