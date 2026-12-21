import { apiError, json, readJsonBody, withApi } from '@/lib/api.server';
import { pocketbaseAdmin } from '@/lib/pocketbase-client.server';
import { pocketbaseAsUser } from '@/lib/pocketbase-public.server';

/**
 * Admin Prodi mengaktifkan (memverifikasi) akun mahasiswa yang belum
 * memasukkan kode OTP, sehingga mahasiswa bisa langsung login.
 *
 * Field "verified" hanya boleh diubah superuser di PocketBase, jadi perubahan
 * dilakukan lewat server setelah dipastikan pemanggilnya benar-benar admin.
 */
export const action = withApi(async ({ request }) => {
  const { id } = await readJsonBody<{ id?: string }>(request);
  if (!id) return apiError(422, 'Akun mahasiswa wajib dipilih.');

  const token = request.headers.get('Authorization');
  const caller = await pocketbaseAsUser(request, token);
  if (!caller) return apiError(401, 'Sesi berakhir. Silakan masuk lagi.');
  if (caller.user.role !== 'admin') return apiError(403, 'Hanya Admin yang dapat memverifikasi akun.');

  let student: { id: string; role: string; verified: boolean };
  try {
    student = await pocketbaseAdmin.getRecord<{ id: string; role: string; verified: boolean }>('users', id);
  } catch {
    return apiError(404, 'Akun mahasiswa tidak ditemukan.');
  }
  if (student.role !== 'mahasiswa') return apiError(400, 'Hanya akun mahasiswa yang dapat diverifikasi di sini.');

  if (!student.verified) {
    try {
      await pocketbaseAdmin.updateRecord('users', id, { verified: true });
    } catch {
      return apiError(500, 'Akun gagal diverifikasi. Coba lagi.');
    }
  }

  return json({ ok: true });
});