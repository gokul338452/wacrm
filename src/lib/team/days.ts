import type { Named } from '@/hooks/use-leads';

export interface Attendance { user_id: string; member_name: string; day: string; sign_in_at: string; sign_out_at: string | null }
export interface Usage { user_id: string; member_name: string; day: string; first_seen_at: string; last_active_at: string; active_seconds: number }
export interface MemberDay { userId: string; name: string; day: string; attendance: Attendance | null; usage: Usage | null; admin: boolean }

/** One row per person per day, newest first. Today lists the whole team, so a missing sign in shows. */
export function memberDays(attendance: Attendance[], usage: Usage[], team: Named[], today: string): MemberDay[] {
  const rows = new Map<string, MemberDay>();
  const at = (userId: string, name: string, day: string) => {
    const member = team.find((m) => m.id === userId);
    const row = rows.get(`${day} ${userId}`) ?? { userId, name: member?.name ?? name, day, attendance: null, usage: null, admin: member?.role === 'owner' || member?.role === 'admin' };
    rows.set(`${day} ${userId}`, row);
    return row;
  };
  for (const m of team) at(m.id, m.name, today);
  for (const a of attendance) at(a.user_id, a.member_name, a.day).attendance = a;
  for (const u of usage) at(u.user_id, u.member_name, u.day).usage = u;
  return [...rows.values()].sort((a, b) => b.day.localeCompare(a.day) || Number(a.admin) - Number(b.admin) || a.name.localeCompare(b.name));
}
/** 4500 seconds as "1 h 15 min". */
export function duration(seconds: number): string {
  const min = Math.floor(seconds / 60);
  return min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${min % 60} min`;
}
