'use client';

import { useState } from 'react';
import { LogIn, LogOut } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/hooks/use-auth';
import type { Named } from '@/hooks/use-leads';
import { useTeamDays } from '@/hooks/use-team-days';
import { formatTime, istTime } from '@/lib/ist';
import { createClient } from '@/lib/supabase/client';
import { duration, memberDays, type MemberDay } from '@/lib/team/days';

const time = (at: string) => formatTime(istTime(at));

function Facts({ row }: { row: MemberDay }) {
  const { attendance: a, usage: u, admin } = row;
  return (
    <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-4">
      {([
        ['Sign in', a ? time(a.sign_in_at) : admin ? 'Not needed' : 'Not marked'],
        ['Sign out', a?.sign_out_at ? time(a.sign_out_at) : admin ? 'Not needed' : 'Not marked'],
        ['First opened CRM', u ? time(u.first_seen_at) : 'Not opened'],
        ['Time in CRM', u ? duration(u.active_seconds) : '0 min'],
      ] as const).map(([k, v]) => <div key={k}><dt className="text-xs text-muted-foreground">{k}</dt><dd className="tabular-nums">{v}</dd></div>)}
    </dl>
  );
}

export function MemberDayRow({ row }: { row: MemberDay }) {
  return <li className="grid gap-2 px-4 py-3 lg:grid-cols-[12rem_1fr] lg:items-center"><span className="truncate text-sm font-medium">{row.name}{row.admin && <span className="font-normal text-muted-foreground"> (admin)</span>}</span><Facts row={row} /></li>;
}

/** Staff mark their own day here. The database sets the time and allows one of each a day. */
export function MarkAttendance({ onMarked }: { onMarked?: () => void }) {
  const { profile, user } = useAuth();
  const { data, failed, reload } = useTeamDays();
  const [busy, setBusy] = useState(false);
  if (!user) return null;
  const row: MemberDay | undefined = data ? memberDays(data.attendance, data.usage, [{ id: user.id, name: profile?.full_name ?? 'You', role: 'agent' }], data.today).find((r) => r.userId === user.id && r.day === data.today) : undefined;
  const mark = async (kind: 'in' | 'out') => {
    setBusy(true);
    const { error } = await createClient().rpc('mark_attendance', { p_kind: kind });
    setBusy(false);
    if (error) toast.error(error.message); else toast.success(kind === 'in' ? 'Signed in for today' : 'Signed out for today');
    await reload();
    onMarked?.();
  };
  const a = row?.attendance;
  return (
    <section aria-label="Mark attendance" className="space-y-3 rounded-xl border border-border bg-card p-4">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="w-full text-sm font-semibold sm:w-auto sm:flex-1">Mark attendance</h2>
        <Button disabled={busy || !row || !!a} onClick={() => void mark('in')}><LogIn /> Sign in</Button>
        <Button variant="outline" disabled={busy || !a || !!a.sign_out_at} onClick={() => void mark('out')}><LogOut /> Sign out</Button>
      </div>
      {row ? <Facts row={row} /> : <p className="text-sm text-muted-foreground">{failed ? 'Could not load attendance. Refresh the page.' : 'Loading attendance'}</p>}
      <p className="text-xs text-muted-foreground">{a?.sign_out_at ? 'Done for today. You can mark again tomorrow.' : 'One sign in and one sign out a day, India time. Neither can be changed once marked.'}</p>
    </section>
  );
}

/** Admin's view of the team today. */
export function TeamToday({ staff }: { staff: Named[] }) {
  const { data, failed } = useTeamDays();
  if (!data) return <p className="text-sm text-muted-foreground">{failed ? 'Could not load the team. Refresh the page.' : 'Loading the team'}</p>;
  return <ul className="-mx-4 -mb-4 divide-y divide-border">{memberDays(data.attendance, data.usage, staff, data.today).filter((r) => r.day === data.today).map((r) => <MemberDayRow key={r.userId} row={r} />)}</ul>;
}
