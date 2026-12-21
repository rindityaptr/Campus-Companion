import type { RecordModel } from 'pocketbase';

// Menampilkan foto profil penulis postingan/komentar dengan fallback inisial.
// `authorAvatar` adalah URL absolut yang dienrich oleh hook campus-community
// (onRecordEnrich) dari record pengguna yang sebenarnya, sehingga selalu
// segar dan identitasnya benar — mekanisme yang sama dengan Community.
export function AuthorAvatar({
  record,
  className = 'avatar',
}: {
  record: RecordModel;
  className?: string;
}) {
  const name = String(record.author_name || 'Pengguna');
  const initials = name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((word: string) => word[0])
    .join('')
    .toUpperCase();

  const url =
    typeof record.author_avatar === 'string' &&
    record.author_avatar.startsWith('/hcgi/platform/api/files/')
      ? record.author_avatar
      : '';

  return (
    <span className={className}>
      {url ? (
        <img
          src={url}
          alt=""
          onError={(event) => {
            event.currentTarget.style.display = 'none';
          }}
        />
      ) : null}
      <span>{initials || 'P'}</span>
    </span>
  );
}
