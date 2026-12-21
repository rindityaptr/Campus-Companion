
import { CalendarDays, Flag, MapPin, MessageCircle, Trash2 } from 'lucide-react';
import type { RecordModel } from 'pocketbase';
import { pocketbaseClient as pb } from '@/lib/pocketbase-client';
import { formatDate } from '@/lib/intl-format';
import { TimeAgo } from '@/components/campus/time-ago';
import { CommunityReport } from '@/components/campus/community-report';

export function CommunityAvatar({ record }: { record: RecordModel }) {
  const initials = String(record.author_name || 'Pengguna')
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
    <span className="community-avatar">
      {url ? (
        <img
          src={url}
          alt=""
          onError={e => {
            e.currentTarget.style.display = 'none';
          }}
        />
      ) : null}
      <span>{initials || 'P'}</span>
    </span>
  );
}

// Menentukan status event berdasarkan tanggal dan waktu Jakarta.
export function getEventStatus(post: RecordModel) {
  if (!post.event_date) return null;

  const today = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());

  const currentTime = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Jakarta',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(new Date());

  const eventDate = String(post.event_date).slice(0, 10);

  if (eventDate < today) {
    return { label: 'Event telah selesai', className: 'event-status-finished' };
  }

  if (eventDate > today) {
    return { label: 'Event mendatang', className: 'event-status-upcoming' };
  }

  // Membaca rentang waktu, misalnya 12.00-17.00 atau 12:00-17:00.
  const times = String(post.event_time || '').match(
    /(?:[01]?\d|2[0-3])[.:][0-5]\d/g
  );

  if (!times || times.length < 2) {
    return { label: 'Event hari ini', className: 'event-status-today' };
  }

  const toMinutes = (value: string) => {
    const [hours, minutes] = value.split(/[.:]/).map(Number);
    return hours * 60 + minutes;
  };

  const now = toMinutes(currentTime);
  const start = toMinutes(times[0]);
  const end = toMinutes(times[times.length - 1]);

  if (now > end) {
    return { label: 'Event telah selesai', className: 'event-status-finished' };
  }

  if (now >= start && now <= end) {
    return {
      label: 'Event sedang berlangsung',
      className: 'event-status-ongoing',
    };
  }

  return { label: 'Event mendatang', className: 'event-status-upcoming' };
}

export function CommunityPostCard({
  post,
  user,
  comments,
  commentsLoading,
  commentsError,
  token,
  onOpen,
  onRemove,
}: {
  post: RecordModel;
  user: RecordModel | null;
  comments: number;
  commentsLoading: boolean;
  commentsError: boolean;
  token: string;
  onOpen: () => void;
  onRemove: () => void;
}) {
  const isEvent = post.kind === 'event';
  const imageUrl =
    post.image && token ? pb.files.getURL(post, post.image, { token }) : '';

  const eventStatus = isEvent ? getEventStatus(post) : null;

  return (
    <article className={`community-card ${isEvent ? 'community-event-card' : ''}`}>
      <div className="community-author">
        <CommunityAvatar record={post} />

        <div className="community-author-info">
          <b>{post.author_name || 'Pengguna'}</b>
          <small>
              <TimeAgo value={post.created}/>{' '}
            · {isEvent ? 'Event' : 'Forum Diskusi'}
          </small>
        </div>

        <CommunityReport post={post} user={user}>
          <Flag size={13} /> Laporkan
        </CommunityReport>

        {(post.owner === user?.id || user?.role === 'admin') && (
          <button
            className="community-delete"
            aria-label="Hapus postingan"
            onClick={onRemove}
          >
            <Trash2 size={15} />
          </button>
        )}
      </div>

      <div className="community-card-content">
        <div className="community-card-text">
          {post.title && <h3>{post.title}</h3>}

            {/* Ringkasan caption: baris baru dirapatkan, maksimal 3 baris lalu "...".
            Caption lengkap tetap tampil di halaman detail postingan. */}
          <p
            className="community-card-excerpt"
            onClick={onOpen}
            title="Buka postingan untuk membaca selengkapnya"
          >
            {String(post.body || '').replace(/\s+/g, ' ').trim()}
          </p>

          {isEvent && (
            <div className="event-meta">
              <span>
                <CalendarDays size={15} />
                {post.event_date
                  ? formatDate(
                      `${String(post.event_date).slice(0, 10)}T00:00:00Z`,
                      { locale: 'id-ID', dateStyle: 'medium' }
                    )
                  : 'Tanggal belum tersedia'}
                {post.event_time ? ` · ${post.event_time}` : ''}
              </span>

              <span>
                <MapPin size={15} />
                {post.event_location || 'Lokasi belum tersedia'}
              </span>
            </div>
          )}
        </div>

        {imageUrl && (
          <button
            className="community-image-button"
            onClick={onOpen}
            aria-label="Lihat detail gambar dan postingan"
          >
            <img src={imageUrl} alt="Poster event atau gambar postingan" />
          </button>
        )}
      </div>

      <div className="community-card-footer">
        <button onClick={onOpen}>
          <MessageCircle size={16} />
          {commentsError
            ? 'Komentar tidak tersedia'
            : commentsLoading
              ? 'Memuat komentar…'
              : `${comments} komentar`}
        </button>

        {isEvent ? (
          <span className={`event-status ${eventStatus?.className || ''}`}>
            {eventStatus?.label || 'Status belum tersedia'}
          </span>
        ) : (
          <button onClick={onOpen}>Lihat Diskusi →</button>
        )}
      </div>
    </article>
  );
}
