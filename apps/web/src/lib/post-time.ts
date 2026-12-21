/**
 * Waktu posting Community gaya relatif:
 * "Baru saja", "35 detik lalu", "5 menit lalu", "3 jam lalu", "2 hari lalu",
 * lalu tanggal biasa ("29 Nov 2026") untuk yang lebih dari 30 hari.
 */
const DAY = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Jakarta' });
const FULL = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false, timeZone: 'Asia/Jakarta' });

/** PocketBase menulis "2026-11-29 05:30:45.123Z"; spasi diganti "T" agar terbaca di semua browser. */
export function parsePbDate(value: unknown): Date | null {
  if (!value) return null;
  const date = new Date(String(value).replace(' ', 'T'));
  return Number.isNaN(date.getTime()) ? null : date;
}

/** Tanggal saja, dipakai sebelum halaman selesai dimuat (agar server & browser sama). */
export function formatPostDate(value: unknown): string {
  const date = parsePbDate(value);
  return date ? DAY.format(date) : '—';
}

/** Tanggal + jam lengkap, untuk keterangan saat kursor diarahkan ke waktu posting. */
export function formatPostFull(value: unknown): string {
  const date = parsePbDate(value);
  return date ? `${FULL.format(date)} WIB` : '';
}

export function formatTimeAgo(value: unknown, now: number): string {
  const date = parsePbDate(value);
  if (!date) return '—';
  const seconds = Math.max(0, Math.floor((now - date.getTime()) / 1000));
  if (seconds < 10) return 'Baru saja';
  if (seconds < 60) return `${seconds} detik lalu`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} menit lalu`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} jam lalu`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days} hari lalu`;
  return DAY.format(date);
}