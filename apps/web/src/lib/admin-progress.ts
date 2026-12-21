import type { RecordModel } from 'pocketbase';

/** A requirement is complete only when its latest submitted evidence is approved. */
export function studentProgress(studentId: string, requirements: RecordModel[], evidence: RecordModel[]) {
 const latest = new Map<string, RecordModel>();
 for (const record of evidence.filter(item => item.owner === studentId).slice().sort((a,b) => String(b.updated || b.created || '').localeCompare(String(a.updated || a.created || '')))) {
  if (!latest.has(record.requirement)) latest.set(record.requirement, record);
 }
 const done = requirements.filter(requirement => latest.get(requirement.id)?.status === 'Disetujui').length;
 return { latest, done, percent: requirements.length ? Math.round(done / requirements.length * 100) : 0 };
}
