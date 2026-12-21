
import { useEffect, useRef, useState } from 'react';
import { Camera, Trash2 } from 'lucide-react';
import type { RecordModel } from 'pocketbase';
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogAction, AlertDialogCancel, } from '@/components/ui/alert-dialog';
import { pocketbaseClient as pb } from '@/lib/pocketbase-client';
import { persistSession } from '@/lib/remember-session';
import { AccountAvatar } from '@/components/campus/account-avatar';
import { useConfirm } from '@/components/campus/confirm-dialog';

export function ProfileAvatar({ user }: { user: RecordModel }) {
  const confirm = useConfirm();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  // Menghilangkan pesan otomatis setelah 3 detik
  useEffect(() => {
    if (!message) return;

    const timer = window.setTimeout(() => {
      setMessage('');
    }, 3000);

    return () => window.clearTimeout(timer);
  }, [message]);
  const [avatar, setAvatar] = useState(String(user.avatar || ''));

  // Sinkronkan jika data user berubah dari PocketBase
  useEffect(() => {
    setAvatar(String(user.avatar || ''));
  }, [user.id, user.avatar]);

  function updateSession(record: RecordModel) {
    if (pb.authStore.record?.id === user.id) {
      pb.authStore.save(pb.authStore.token, record);
    }

    if (localStorage.getItem('cc_session_only') === '1') {
      persistSession(false);
    }
  }

  async function upload(file: File | undefined) {
    if (busy || !file) return;

    if (
      file.size > 5242880 ||
      !['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.type)
    ) {
      setMessage('Gunakan JPG, PNG, WEBP, atau GIF maksimal 5 MB. Format SVG tidak didukung.');
      if (input.current) input.current.value = '';
      return;
    }

    setBusy(true);
    setMessage('');

    try {
      const data = new FormData();
      data.set('avatar', file);

      const updated = await pb.collection('users').update(user.id, data);

      setAvatar(String(updated.avatar || ''));
      updateSession(updated);
      setMessage('Foto profil berhasil diperbarui.');
    } catch (error) {
      console.error('[PROFILE AVATAR] Upload gagal:', error);
      setMessage('Foto profil gagal diperbarui. Coba lagi.');
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  }

  async function removeAvatar() {
    if (busy || !avatar) return;

    setBusy(true);
    setMessage('');

    try {
      // Kosongkan field file avatar pada PocketBase
      const updated = await pb.collection('users').update(user.id, {
        avatar: '',
      });

      // Perbarui tampilan dan data sesi
      setAvatar(String(updated.avatar || ''));
      updateSession(updated);

      setMessage('Foto profil berhasil dihapus.');
    } catch (error) {
      console.error('[PROFILE AVATAR] Hapus gagal:', error);
      setMessage('Foto profil gagal dihapus. Periksa Console browser.');
    } finally {
      setBusy(false);
      // Tutup pop-up konfirmasi setelah proses hapus selesai (berhasil atau gagal),
      // supaya pesan hasilnya terlihat di bawah foto.
      setConfirmOpen(false);
    }
  }

  return (
    <div className="profile-avatar-wrap">
      <AccountAvatar
        user={{ ...user, avatar }}
        className="profile-avatar"
      />

      <button
        type="button"
        className="profile-camera"
        disabled={busy}
        aria-label="Ganti foto profil"
        title="Ganti foto profil"
        onClick={() => input.current?.click()}
      >
        <Camera size={16} />
      </button>

      {avatar !== '' && (
        <button
          type="button"
          className="profile-remove-avatar"
          disabled={busy}
          aria-label="Hapus foto profil"
          title="Hapus foto profil"
          onClick={() => setConfirmOpen(true)}
        >
          <Trash2 size={16} />
        </button>
      )}

      <input
        id="profile-avatar-file"
        ref={input}
        type="file"
        tabIndex={-1}
        accept="image/jpeg,image/png,image/webp,image/gif"
        className="profile-file-input"
        aria-label="Pilih foto profil"
        onChange={(event) => void upload(event.target.files?.[0])}
      />

      {message && (
        <small className="profile-avatar-message" role="status">
          {message}
        </small>
      )}

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent className="rounded-2xl max-w-sm">
          <AlertDialogHeader>
            <div className="mx-auto mb-2 flex h-14 w-14 items-center justify-center rounded-full bg-red-100 text-red-600">
              <Trash2 size={26} />
            </div>

            <AlertDialogTitle className="text-center">
              Hapus Foto Profil?
            </AlertDialogTitle>

            <AlertDialogDescription className="text-center">
              Apakah kamu yakin ingin menghapus foto profil ini?
              Foto profil yang dihapus tidak dapat dikembalikan.
            </AlertDialogDescription>
          </AlertDialogHeader>

          <AlertDialogFooter className="sm:flex-row sm:justify-center gap-2">
            <AlertDialogCancel disabled={busy}>
              Batal
            </AlertDialogCancel>

            <AlertDialogAction
              disabled={busy}
              className="bg-red-600 hover:bg-red-700 text-white"
              onClick={(event) => {
                event.preventDefault();
                void removeAvatar();
              }}
            >
              {busy ? 'Menghapus...' : 'Ya, Hapus'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
