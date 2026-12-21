// Gunakan mesin PocketBase yang sudah ada tanpa menduplikasi daftar atau aturannya.
import '../../../pocketbase/pb_hooks/profanity.js';

declare global {
  var campusAdvisorCensor: (text: string) => string;
  var campusAdvisorContentCensor: (content: unknown) => unknown;
}

/** Kamus dan format Community bersama untuk pesan pengguna, jawaban, dan log AI. */
export function censorAdvisorMessage(text: string): string {
  return globalThis.campusAdvisorCensor(text);
}

/** Memulihkan format log lama dan menyensor blok berurutan tanpa mengubah metadata. */
export function censorAdvisorContent(content: unknown): unknown {
  return globalThis.campusAdvisorContentCensor(content);
}
