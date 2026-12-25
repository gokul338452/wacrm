/** Dates in India time, always written "26 Dec 2026", whatever the device is set to. */
const IST_MS = 5.5 * 3600_000; // India has no daylight saving.
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** The moment shifted so its UTC fields read as India time. */
const shifted = (at: string | number | Date) => new Date(new Date(at).getTime() + IST_MS);

/** India calendar day, "2026-12-26". */
export const istDay = (at: string | number | Date = Date.now()): string => shifted(at).toISOString().slice(0, 10);
/** India clock time, "10:00". */
export const istTime = (at: string | number | Date): string => shifted(at).toISOString().slice(11, 16);
/** The moment of a clock time on an India day. */
export const istMoment = (day: string, time = '00:00'): string => new Date(`${day}T${time}:00+05:30`).toISOString();
export function addDays(day: string, n: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
/** "2026-12-26" as "26 Dec 2026". */
export function formatDay(day: string): string {
  const [y, m, d] = day.split('-').map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
}
/** "10:00" as "10:00 AM". */
export function formatTime(time: string): string {
  const [h, m] = time.split(':').map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}
/** "26 Dec 2026", or "26 Dec 2026, 10:00 AM" with the time. Empty for a missing or bad date. */
export function formatDate(at: string | number | Date | null | undefined, time = false): string {
  if (at === null || at === undefined || at === '' || Number.isNaN(new Date(at).getTime())) return '';
  return formatDay(istDay(at)) + (time ? `, ${formatTime(istTime(at))}` : '');
}
export const monthLabel = (day: string): string => `${MONTHS[Number(day.slice(5, 7)) - 1]} ${day.slice(0, 4)}`;
