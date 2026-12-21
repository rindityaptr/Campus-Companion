import { apiError, json, readJsonBody, withApi } from '@/lib/api.server';
import logger from '@/lib/logger.server';
import { pocketbaseAdmin } from '@/lib/pocketbase-client.server';
import PocketBase from 'pocketbase';
import { clientAddress } from '@/lib/rate-limit.server';

/**
 * Role-validated login by NIM (mahasiswa) or NIDN (dosen).
 *
 * PocketBase authenticates by email + password, so we resolve the identifier
 * to the account's email server-side (superuser lookup, never exposed), enforce
 * that the account's role matches the chosen tab, then run the standard
 * auth-with-password call anonymously so the returned record has hidden fields
 * stripped exactly as a normal client sign-in would.
 */
export const action = withApi(async ({ request }) => {
	const { identifier, password, role } = await readJsonBody<{
		identifier?: string;
		password?: string;
		role?: string;
	}>(request);

	if (!identifier || !password || !role) {
		return apiError(422, 'NIM/NIDN, kata sandi, dan peran wajib diisi.');
	}
	if (role !== 'mahasiswa' && role !== 'dosen') {
		return apiError(422, 'Peran tidak valid.');
	}

	const field = role === 'mahasiswa' ? 'nim' : 'nidn';
	const trimmed = identifier.trim();

	type Account = { id: string; email: string; role: string; verified: boolean };
	type PbError = { status?: number; response?: { message?: string; data?: Record<string, unknown>; }; };
	const label = role === 'mahasiswa' ? 'NIM' : 'NIDN';
	const invalidCredentialsMessage = `${label} atau kata sandi tidak cocok.`;
	const busyMessage = 'Server sedang sibuk. Tunggu 1–2 menit lalu coba lagi.';

	let account: Account | undefined;
	try {
		const result = await pocketbaseAdmin.listRecords<Account>('users', {
			filter: pocketbaseAdmin.filter(`${field} = {:value} && role = {:role}`, { value: trimmed, role }),
			perPage: 2,
		});
		if (result.items.length > 1) {
			return apiError(409, `${label} ini terdaftar di lebih dari satu akun. Hubungi Admin.`);
		}
		account = result.items[0];
	} catch (err) {
		// Gagal mencari akun BUKAN berarti NIM salah (mis. server sibuk/limit).
		logger.error('login: pencarian akun gagal', String(err));
		return apiError((err as PbError).status === 429 ? 429 : 503, busyMessage);
	}

	if (!account) {
		return apiError(401, invalidCredentialsMessage);
	}
	if (account.role !== role) {
		return apiError(403, 'Peran yang dipilih tidak sesuai dengan akun ini.');
	}


	// Verifikasi password menggunakan klien PocketBase anonim.
	// Pencarian akun tetap menggunakan superuser di atas.
	let data: { token: string; record: { id: string } };

	try {
		const pbUrl = process.env.POCKETBASE_URL || 'http://localhost:8090';
		const loginClient = new PocketBase(pbUrl);
		loginClient.autoCancellation(false);

		// Teruskan IP asli pengguna agar batas percobaan PocketBase
		// tidak dibebankan ke satu IP server aplikasi.
		const address = clientAddress(request);

		if (address) {
			loginClient.beforeSend = (url, options) => ({
				url,
				options: {
					...options,
					headers: {
						...options.headers,
						'X-Real-IP': address,
					},
				},
			});
		}

		data = await loginClient.send<{ token: string; record: { id: string } }>(
			'/api/collections/users/auth-with-password',
			{
				method: 'POST',
				body: {
					identity: account.email,
					password,
				},
			},
		);
	} catch (err) {
		const pbError = err as PbError;
		const status = pbError.status;

		// Catat alasan penolakan tanpa mencatat password atau token.
		logger.error(
			'login: auth-with-password gagal',
			'status:',
			status,
			'message:',
			pbError.response?.message || 'Tidak ada pesan',
			'details:',
			JSON.stringify(pbError.response?.data || {}),
		);

		if (status === 403 && !account.verified) {
			return json(
				{
					error: 'Akun belum diaktifkan. Kode OTP aktivasi dikirim ke email kampus Anda.',
					unverified: true,
					email: account.email,
				},
				{ status: 403 },
			);
		}

		if (status === 400) {
			return apiError(401, invalidCredentialsMessage);
		}

		if (status === 429) {
			return apiError(429, 'Terlalu banyak percobaan masuk. Jika akun mencapai 10 kata sandi salah, tunggu hingga 15 menit sebelum mencoba lagi.');
		}

		if (status === 403) {
			return apiError(
				403,
				'Akun Anda sedang dinonaktifkan atau tidak dapat masuk. Hubungi Admin Prodi.',
			);
		}

		logger.error('login: kesalahan server tidak terduga', String(err));
		return apiError(503, busyMessage);
	}


	// Ambil ulang data akun dengan token mahasiswa itu sendiri, supaya field
	// tersembunyi tetap tersaring seperti login biasa.
	const pbUrl = process.env.POCKETBASE_URL || 'http://localhost:8090';
	let record: unknown = data.record;
	try {
		const res = await fetch(`${pbUrl}/api/collections/users/records/${data.record.id}`, { headers: { Authorization: data.token } });
		if (res.ok) record = await res.json();
	} catch {
		/* pakai data dari hasil login */
	}
	return json({ token: data.token, record });
});