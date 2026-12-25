import { UNIVERSITY_UPDATE_TEXT } from '@/lib/drafts/quickenrol-drafts';
import { DAILY_LIMIT, type Lead } from './leads';

/** Not picked up (with a working number) or not interested. */
export const wantsUpdate = (l: Lead) => !l.disabled && !l.deleted_at && (l.status === 'not_interested' || (l.status === 'not_picked_up' && l.stage !== 'wrong_number'));

/** Each person's leads for an India day: five at a time, moving on every day until all have had a turn. */
export function updatesFor(leads: Lead[], day: string): { assignee: string | null; total: number; leads: Lead[] }[] {
  const groups = new Map<string | null, Lead[]>();
  for (const l of leads.filter(wantsUpdate)) groups.set(l.assigned_to ?? null, [...(groups.get(l.assigned_to ?? null) ?? []), l]);
  const dayNumber = Math.floor(Date.parse(`${day}T00:00:00Z`) / 86_400_000);
  return [...groups].map(([assignee, all]) => {
    all.sort((a, b) => a.id.localeCompare(b.id));
    const rounds = Math.ceil(all.length / DAILY_LIMIT);
    const from = (dayNumber % rounds) * DAILY_LIMIT;
    return { assignee, total: all.length, leads: all.slice(from, from + DAILY_LIMIT) };
  });
}
export const updateText = (l: Pick<Lead, 'name' | 'university' | 'course'>) => {
  const values: Record<string, string> = { name: l.name?.trim() || 'Student', university: l.university?.trim() || 'your preferred university', course: l.course?.trim() || 'your preferred course' };
  return UNIVERSITY_UPDATE_TEXT.replace(/\{(\w+)\}/g, (all, key: string) => values[key] ?? all);
};
