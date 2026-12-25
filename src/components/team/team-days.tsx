'use client';

import { useState } from 'react';
import { LogIn, LogOut } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/hooks/use-auth';
import { useTeamDays } from '@/hooks/use-team-days';
import { formatTime, istTime } from '@/lib/ist';
import { createClient } from '@/lib/supabase/client';
import { duration, memberDays, type MemberDay } from '@/lib/team/days';

export const clock = (at: string) => formatTime(istTime(at));

function Facts({ row }: { row: MemberDay }) {
  const { attendance: a, usage: u, admin } = row;
  return (
    <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-4">
      {([
        ['Sign in', a ? clock(a.sign_in_at) : admin ? 'Not needed' : 'Not marked'],
        ['Sign out', a?.sign_out_at ? clock(a.sign_out_at) : admin ? 'Not needed' : 'Not marked'],
        ['First opened CRM', u ? clock(u.first_seen_at) : 'Not opened'],
        ['Time in CRM', u ? duration(u.active_seconds) : '0 min'],
      ] as const).map(([k, v]) => <div key={k}><dt className="text-xs text-muted-foreground">{k}</dt><dd className="tabular-nums">{v}</dd></div>)}
    </dl>
  );
}

export function MemberDayRow({ row }: { row: MemberDay }) {
  return <li className="grid min-w-0 gap-2 px-4 py-3 lg:grid-cols-[12rem_1fr] lg:items-center"><span className="truncate text-sm font-medium" title={row.name}>{row.name}{row.admin && <span className="font-normal text-muted-foreground"> (admin)</span>}</span><Facts row={row} /></li>;
}

type TeamData = NonNullable<ReturnType<typeof useTeamDays>['data']>;
export const myDay = (data: TeamData, id: string, name?: string | null) =>
  memberDays(data.attendance, data.usage, [{ id, name: name ?? 'You', role: 'agent' }], data.today).find((r) => r.userId === id && r.day === data.today);

/** Staff mark their own day here. The database sets the time and allows one of each a day. */
export function AttendanceMarker({ row, failed, reload }: { row?: MemberDay; failed: boolean; reload: () => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const mark = async (kind: 'in' | 'out') => {
    setBusy(true);
    const { error } = await createClient().rpc('mark_attendance', { p_kind: kind });
    setBusy(false);
    if (error) toast.error(error.message); else toast.success(kind === 'in' ? 'Signed in for today' : 'Signed out for today');
    await reload();
  };
  const a = row?.attendance;
  return (
    <>
      <div className="grid grid-cols-2 gap-2 sm:flex">
        <Button className="max-md:h-11" disabled={busy || !row || !!a} onClick={() => void mark('in')}><LogIn /> Sign in</Button>
        <Button className="max-md:h-11" variant="outline" disabled={busy || !a || !!a.sign_out_at} onClick={() => void mark('out')}><LogOut /> Sign out</Button>
      </div>
      {row ? <Facts row={row} /> : <p className="text-sm text-muted-foreground">{failed ? 'Could not load attendance. Refresh the page.' : 'Loading attendance'}</p>}
      <p className="text-xs text-muted-foreground">{a?.sign_out_at ? 'Done for today. You can mark again tomorrow.' : 'One sign in and one sign out a day, India time. Neither can be changed once marked.'}</p>
    </>
  );
}

export function MarkAttendance({ onMarked }: { onMarked?: () => void }) {
  const { profile, user } = useAuth();
  const { data, failed, reload } = useTeamDays();
  if (!user) return null;
  return (
    <section aria-label="Mark attendance" className="space-y-3 rounded-xl border border-border bg-card p-4">
      <h2 className="text-sm font-semibold">Mark attendance</h2>
      <AttendanceMarker row={data ? myDay(data, user.id, profile?.full_name) : undefined} failed={failed} reload={async () => { await reload(); onMarked?.(); }} />
    </section>
  );
}

const TEAM_SHOWN = 5;
/** Admin's short view of the team today. The Attendance page has everyone and every detail. */
export function TeamTodayList({ rows, failed }: { rows: MemberDay[] | null; failed: boolean }) {
  if (!rows) return <p className="px-4 py-3 text-sm text-muted-foreground">{failed ? 'Could not load the team. Refresh the page.' : 'Loading the team'}</p>;
  return (
    <ul className="divide-y divide-border">
      {rows.slice(0, TEAM_SHOWN).map(({ userId, name, admin, attendance: a, usage: u }) => (
        <li key={userId} className="px-4 py-2.5 text-sm">
          <span className="flex min-w-0 justify-between gap-3"><span className="truncate font-medium" title={name}>{name}{admin && <span className="font-normal text-muted-foreground"> (admin)</span>}</span>
            <span className="shrink-0 text-xs text-muted-foreground tabular-nums">{u ? duration(u.active_seconds) : '0 min'} in CRM</span></span>
          <span className="block text-xs text-muted-foreground tabular-nums">{a ? `Signed in ${clock(a.sign_in_at)}, ${a.sign_out_at ? `signed out ${clock(a.sign_out_at)}` : 'not signed out'}` : admin ? 'Sign in not needed' : 'Not signed in'}</span>
        </li>
      ))}
      {rows.length > TEAM_SHOWN && <li className="px-4 py-2.5 text-xs text-muted-foreground">And {rows.length - TEAM_SHOWN} more on the Attendance page</li>}
    </ul>
  );
}
