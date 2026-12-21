import { apiError, json, readJsonBody, withApi } from '@/lib/api.server';
import { pocketbaseAdmin } from '@/lib/pocketbase-client.server';

/**
 * Dosen PA password recovery by NIDN.
 *
 *  1. `request`: resolve the NIDN to the dosen's stored campus email (superuser
 *     lookup), request a one-time PocketBase OTP for that email, and return only
 *     a masked copy of the address. The OTP email is branded by the
 *     `onMailerRecordOTPSend` hook in campus-signup.pb.js.
 *  2. `verify`: confirm the OTP via the standard auth-with-otp endpoint, then
 *     set a new password through the superuser client. The OTP is consumed by
 *     verification, so the dosen then signs in normally with NIDN + new password.
 */
function maskEmail(email: string): string {
	const [name, domain] = email.split('@');
	if (!name || !domain) return '***';
	return `${name.slice(0, 1)}***@${domain}`;
}

export const action = withApi(async ({ request }) => {
	const body = await readJsonBody<{
		intent?: string;
		nidn?: string;
		otpId?: string;
		code?: string;
		newPassword?: string;
	}>(request);

	const pbUrl = process.env.POCKETBASE_URL || 'http://localhost:8090';

	if (body.intent === 'request') {
		const nidn = (body.nidn || '').trim();
		if (!nidn) return apiError(422, 'NIDN wajib diisi.');

		let dosen: { email: string; role: string } | undefined;
		try {
			const result = await pocketbaseAdmin.listRecords<{ email: string; role: string }>('users', {
				filter: pocketbaseAdmin.filter("nidn = {:value} && role = 'dosen'", { value: nidn }),
				perPage: 1,
			});
			dosen = result.items[0];
		} catch {
			/* fall through */
		}

		if (!dosen || dosen.role !== 'dosen') {
			return apiError(404, 'NIDN tidak ditemukan. Hubungi Admin jika Anda lupa NIDN.');
		}

		const otpRes = await fetch(`${pbUrl}/api/collections/users/request-otp`, {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ email: dosen.email }),
		});

		if (otpRes.status === 429) {
			return apiError(429, 'Tunggu 60 detik sebelum meminta kode OTP ulang. Jika batas permintaan tercapai, coba lagi nanti.');
		}
		if (!otpRes.ok) {
			throw new Error(`Pengiriman OTP gagal: ${otpRes.status} ${otpRes.statusText}`);
		}

		const { otpId } = (await otpRes.json()) as { otpId: string };
		return json({ otpId, maskedEmail: maskEmail(dosen.email) });
	}

	if (body.intent === 'verify') {
		const { otpId, code, newPassword } = body;
		if (!otpId || !code || !newPassword) {
			return apiError(422, 'Kode OTP dan kata sandi baru wajib diisi.');
		}
		if (typeof newPassword !== 'string' || newPassword.length < 8 || !/[a-zA-Z]/.test(newPassword) || !/[0-9]/.test(newPassword)) {
			return apiError(422, 'Kata sandi baru minimal 8 karakter dan harus berisi setidaknya satu huruf dan satu angka.');
		}

		const verifyRes = await fetch(`${pbUrl}/api/collections/users/auth-with-otp`, {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ otpId, password: code }),
		});

		if (!verifyRes.ok) {
			return apiError(401, 'Kode OTP salah atau sudah kedaluwarsa.');
		}

		const verified = (await verifyRes.json()) as { record?: { id: string; role?: string } };
		if (!verified.record?.id) {
			throw new Error('Verifikasi OTP gagal: respons tidak memuat akun. Minta kode OTP baru dan coba lagi.');
		}
		if (verified.record.role !== 'dosen') {
			return apiError(403, 'OTP ini bukan untuk akun Dosen. Gunakan alur pemulihan yang sesuai dengan peran akun Anda.');
		}

		try {
			await pocketbaseAdmin.updateRecord('users', verified.record.id, {
				password: newPassword,
				passwordConfirm: newPassword,
			});
		} catch (err) {
			throw new Error('Kata sandi Dosen belum berhasil diperbarui. Minta kode OTP baru dan coba lagi; jika tetap gagal, hubungi Admin.', { cause: err });
		}

		return json({ ok: true });
	}

	return apiError(422, 'Permintaan tidak valid.');
});
