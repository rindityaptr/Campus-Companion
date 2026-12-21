import { censorAdvisorMessage } from '@/lib/advisor-censor';

/** Normalize presentation without removing censorship stars or adding filler. */
export function formatAdvisorAnswer(content: string, complete = true): string {
  const paragraph = censorAdvisorMessage(content)
    .replace(/(^|[\s(])\*\*([^*\n]+)\*\*(?=$|[\s).,!?:;])/g, '$1$2')
    .replace(/[`"'‘’“”]/g, '')
    .replace(/^\s*(?:#{1,6}|[-•]|\d+[.)])\s+/gm, '')
    .replace(/\s+/g, ' ');
  // Preserve a trailing separator during streaming so adjacent chunks stay apart.
  const safe = censorAdvisorMessage(paragraph);
  return complete ? safe.trim() : safe.trimStart();
}
