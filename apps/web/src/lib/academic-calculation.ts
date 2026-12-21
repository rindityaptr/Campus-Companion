import type { RecordModel } from 'pocketbase';

export const MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

export type AcademicSettings = { study_years: number; graduation_month: number; deadline_day: number; deadline_month: number };
export function academicSettings(record: RecordModel): AcademicSettings {
 const valid = (value: unknown, min: number, max: number, fallback: number) => {
  const number = Number(value);
  return Number.isInteger(number) && number >= min && number <= max ? number : fallback;
 };
 return { study_years: valid(record.study_years, 1, 20, 4), graduation_month: valid(record.graduation_month, 1, 12, 8), deadline_day: valid(record.deadline_day, 1, 31, 30), deadline_month: valid(record.deadline_month, 1, 12, 6) };
}

/** Kalender akademik: semester ganjil mulai Agustus, genap mulai Februari (WIB). */
export function calculateAcademic(cohort: unknown, settings: AcademicSettings, now: number | null) {
 const raw = String(cohort ?? '').trim();
 if (!/^\d{4}$/.test(raw)) return null;
 const year = Number(raw);
 if (year < 1900 || year > 9999 - settings.study_years) return null;
 const finalYear = year + settings.study_years;
 const lastDay = new Date(Date.UTC(finalYear, settings.deadline_month, 0)).getUTCDate();
 const day = Math.min(settings.deadline_day, lastDay);
 let semester: number | null = null;
 if (now !== null) {
  const jakarta = new Date(now + 7 * 60 * 60 * 1000);
  const currentYear = jakarta.getUTCFullYear();
  const month = jakarta.getUTCMonth() + 1;
  const academicYear = month >= 8 ? currentYear : currentYear - 1;
  semester = Math.max(0, (academicYear - year) * 2 + (month >= 8 || month === 1 ? 1 : 2));
 }
 return {
  semester,
  totalSemesters: settings.study_years * 2,
  deadline: `${day} ${SHORT_MONTHS[settings.deadline_month - 1]} ${finalYear}`,
  deadlineTime: Date.UTC(finalYear, settings.deadline_month - 1, day, 16, 59, 59),
  graduation: `${MONTHS[settings.graduation_month - 1]} ${finalYear}`,
 };
}

export function semesterLabel(semester: number | null, total: number) {
 if (semester === null) return 'Memuat…';
 if (semester === 0) return 'Belum dimulai';
 // BUG-02: angkatan lama tidak lagi tampil "13 dari 8".
 if (semester > total) return `${semester} (melewati masa studi ${total} semester)`;
 return `${semester} dari ${total}`;
}