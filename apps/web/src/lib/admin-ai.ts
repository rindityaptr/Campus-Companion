import type { RecordModel } from 'pocketbase';
import { censorAdvisorContent, censorAdvisorMessage } from '@/lib/advisor-censor';

export type AiLog = RecordModel & { userId: string; role: string; content: unknown; created: string };
export type AiGuide = RecordModel & { title: string; body: string; category?: string; inactive?: boolean };
export type AiUser = { id: string; name: string; identifier: string; role: string; questions: number; answers: number; latest: string; accountExists: boolean };

const object = (value: unknown): Record<string, unknown> | null =>
  value !== null && typeof value === 'object' ? value as Record<string, unknown> : null;

/** Show only visible messages, never reasoning or tool arguments stored in events. */
function rawAiLogText(log: AiLog): string {
  const content = censorAdvisorContent(log.content);
  if (typeof content === 'string') return content;
  if (!Array.isArray(content)) return '';
  return content.map(value => {
    const block = object(value);
    if (!block) return '';
    if (log.role === 'user' && block.type === 'text' && typeof block.text === 'string') return block.text;
    const data = object(block.data);
    if (log.role === 'assistant' && block.type === 'content' && typeof data?.content === 'string') return data.content;
    return '';
  }).join('');
}

/** Tampilan, pencarian, FAQ, dan CSV menyensor pertanyaan serta jawaban. */
export function aiLogText(log: AiLog): string {
  const text = rawAiLogText(log);
  return censorAdvisorMessage(text);
}

export function aiLogAttachments(log: AiLog): number {
  const content = censorAdvisorContent(log.content);
  if (!Array.isArray(content)) return 0;
  return content.filter(value => {
    const block = object(value);
    const data = object(block?.data);
    return block?.type === 'image' || (block?.type === 'tool_result' && data?.tool_name === 'generate_image');
  }).length;
}

export function aiUsers(logs: AiLog[], accounts: RecordModel[]): AiUser[] {
  const profiles = new Map(accounts.map(account => [account.id, account]));
  const grouped = new Map<string, AiUser>();
  for (const log of logs) {
    if (!log.userId) continue;
    const account = profiles.get(log.userId);
    const user = grouped.get(log.userId) ?? {
      id: log.userId,
      name: typeof account?.name === 'string' && account.name ? account.name : 'Nama tidak tersedia',
      identifier: String(account?.nim || account?.nidn || account?.email || log.userId),
      role: String(account?.role || ''),
      questions: 0, answers: 0, latest: '', accountExists: Boolean(account),
    };
    if (log.role === 'user') user.questions += 1;
    if (log.role === 'assistant') user.answers += 1;
    if (log.created > user.latest) user.latest = log.created;
    grouped.set(log.userId, user);
  }
  return [...grouped.values()].sort((a, b) => b.latest.localeCompare(a.latest));
}

export function aiDate(value: string): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Tanggal tidak tersedia';
  return new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta' }).format(date);
}

export function aiRole(role: string): string {
  return ({ mahasiswa: 'Mahasiswa', dosen: 'Dosen PA', admin: 'Admin' } as Record<string, string>)[role] || 'Peran tidak tersedia';
}

export function frequentAiQuestions(logs: AiLog[]): { text: string; count: number }[] {
  const groups = new Map<string, { text: string; count: number }>();
  for (const log of logs) {
    if (log.role !== 'user') continue;
    const text = aiLogText(log).trim();
    if (!text) continue;
    const key = text.toLocaleLowerCase('id-ID').replace(/\s+/g, ' ').replace(/[?!.,]+$/g, '');
    const item = groups.get(key) || { text, count: 0 };
    item.count += 1;
    groups.set(key, item);
  }
  return [...groups.values()].filter(item => item.count > 1).sort((a, b) => b.count - a.count).slice(0, 10);
}
