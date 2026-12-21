import { useEffect, useState } from 'react';
import { formatPostDate, formatPostFull, formatTimeAgo } from '@/lib/post-time';

/**
 * Menampilkan "Baru saja", "5 menit lalu", "1 hari lalu", dan memperbarui
 * dirinya sendiri setiap 15 detik. Arahkan kursor untuk melihat waktu lengkap.
 */
export function TimeAgo({ value }: { value: unknown }) {
  // Sebelum halaman selesai dimuat, tampilkan tanggal (sama di server dan browser).
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 15000);
    return () => window.clearInterval(timer);
  }, []);
  return <time dateTime={String(value || '')} title={formatPostFull(value)}>{now === null ? formatPostDate(value) : formatTimeAgo(value, now)}</time>;
}