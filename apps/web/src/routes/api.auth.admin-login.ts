import { apiError, json, readJsonBody, withApi } from '@/lib/api.server';
import { clientAddress } from '@/lib/rate-limit.server';

/**
 * Separate, server-validated Admin Prodi login by email + password. The role
 * is checked server-side so a non-admin account can never reach the admin
 * dashboard through this endpoint, and Admin is never offered as a public
 * registration choice.
 */
export const action = withApi(async ({ request }) => {
	const { email, password } = await readJsonBody<{ email?: string; password?: string }>(request);

	if (!email || !password) {
		return apiError(422, 'Email dan kata sandi wajib diisi.');
	}

	const pbUrl = process.env.POCKETBASE_URL || 'http://localhost:8090';
	const authRes = await fetch(`${pbUrl}/api/collections/users/auth-with-password`, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json', ...(clientAddress(request) ? { 'X-Real-IP': clientAddress(request)! } : {}) },
		body: JSON.stringify({ identity: email.trim().toLowerCase(), password }),
	});

	if (authRes.status === 429) {
		return apiError(429, 'Terlalu banyak percobaan masuk. Jika akun mencapai 10 kata sandi salah, tunggu hingga 15 menit sebelum mencoba lagi.');
	}
	if (!authRes.ok) {
		return apiError(401, 'Email atau kata sandi salah.');
	}

	const data = (await authRes.json()) as { token: string; record: { role?: string } };

	if (data.record?.role !== 'admin') {
		return apiError(403, 'Akun ini bukan Admin. Gunakan halaman masuk Mahasiswa atau Dosen.');
	}

	return json({ token: data.token, record: data.record });
});
