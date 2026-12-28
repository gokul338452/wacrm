'use client';

import Link from 'next/link';
import { useState, type ReactNode } from 'react';
import { LeadCard } from '@/components/leads/lead-card';
import { seeAll } from '@/components/leads/recent-activity';
import { AttendanceMarker, TeamTodayList, clock, myDay } from '@/components/team/team-days';
import { Ring, percent } from '@/components/ui/ring';
import { useAuth } from '@/hooks/use-auth';
import type { Named } from '@/hooks/use-leads';
import { useNow } from '@/hooks/use-now';
import { useTeamDays } from '@/hooks/use-team-days';
import { dueOf, followupProgress, type Lead } from '@/lib/leads/leads';
import { memberDays } from '@/lib/team/days';
import { cn } from '@/lib/utils';

const SHOWN = 5;
type Part = 'attendance' | 'followups';

/** Attendance and follow-ups for today in one card: side by side on a wide screen, two tabs on a phone. */
export function TodayCard({ leads, staff, isAdmin, onOpen }: { leads: Lead[] | null; staff: Named[]; isAdmin: boolean; onOpen: (id: string) => void }) {
  const { user, profile, accountRole } = useAuth();
  const { data, failed, reload } = useTeamDays();
  const [picked, setPicked] = useState<Part | null>(null);

  const now = useNow();
  const { overdue, urgent, today, done } = followupProgress(leads ?? [], now);
  const due = (leads ?? []).filter((l) => ['overdue', 'urgent', 'today'].includes(dueOf(l, now) ?? '')).sort((a, b) => a.next_followup!.localeCompare(b.next_followup!));
  const all = done + due.length;

  const team = data && isAdmin ? memberDays(data.attendance, data.usage, staff, data.today).filter((r) => r.day === data.today) : null;
  const expected = team?.filter((r) => !r.admin) ?? [];
  const present = expected.filter((r) => r.attendance).length;
  const mine = data && !isAdmin && user ? myDay(data, user.id, profile?.full_name) : undefined;
  const signedIn = mine?.attendance;

  // Someone who has not signed in yet sees the sign in button first.
  const tab = picked ?? (accountRole && !isAdmin && mine && !signedIn ? 'attendance' : 'followups');
  const head = (part: Part, title: string, line: string, ring: ReactNode) => (
    <button type="button" aria-pressed={tab === part} onClick={() => setPicked(part)}
      className={cn('flex min-w-0 flex-col items-center gap-2 border-b-2 px-3 py-3 text-center md:pointer-events-none md:flex-row md:border-b-0 md:px-4 md:pb-2 md:text-left',
        tab === part ? 'border-primary' : 'border-transparent', part === 'followups' && 'md:border-l md:border-l-border')}>
      {ring}
      <span className="min-w-0"><span className="block text-sm font-semibold">{title}</span><span className="block text-xs text-muted-foreground">{line}</span></span>
    </button>
  );
  const body = (part: Part) => cn('col-span-2 min-w-0 border-t border-border md:col-span-1 md:block md:border-t-0', tab !== part && 'hidden', part === 'followups' && 'md:border-l');

  const attendanceLine = failed && !data ? 'Could not load'
    : !data || !accountRole ? 'Loading'
    : isAdmin ? (expected.length ? `${present} of ${expected.length} staff signed in` : 'No staff to sign in yet')
    : !signedIn ? 'Not signed in yet'
    : signedIn.sign_out_at ? `${clock(signedIn.sign_in_at)} to ${clock(signedIn.sign_out_at)}` : `Signed in at ${clock(signedIn.sign_in_at)}`;
  const followLine = !leads ? 'Loading' : !all ? 'Nothing due' : `${done} done, ${today} later today, ${urgent} urgent, ${overdue} overdue`;

  return (
    <section aria-label="Today" className="overflow-hidden rounded-xl border border-border bg-card">
      <h2 className="px-4 pt-3 text-sm font-semibold">Today</h2>
      <div className="grid grid-cols-2">
        {head('attendance', 'Attendance', attendanceLine, isAdmin
          ? <Ring part={present} total={expected.length} color="text-emerald-500" label={`Attendance ${percent(present, expected.length)}, ${attendanceLine}`} />
          : <Ring part={signedIn ? 1 : 0} total={1} color="text-emerald-500" label={`Attendance: ${attendanceLine}`} center={signedIn ? (signedIn.sign_out_at ? 'Done' : 'In') : '–'} />)}
        {head('followups', 'Follow-ups', followLine, <Ring part={done} total={all} color="text-amber-500" label={`Follow-ups ${percent(done, all)} done, ${followLine}`} />)}
        <div className={body('attendance')}>
          {isAdmin ? <TeamTodayList rows={team} failed={failed} /> : <div className="space-y-3 px-4 py-3"><AttendanceMarker row={mine} failed={failed} reload={() => { setPicked('attendance'); return reload(); }} /></div>}
          <div className="px-4 pb-2 md:pb-3"><Link href="/attendance" className={seeAll}>See all attendance</Link></div>
        </div>
        <div className={body('followups')}>
          {!leads && <p className="px-4 py-3 text-sm text-muted-foreground">Loading follow-ups</p>}
          {leads && !due.length && <p className="px-4 py-3 text-sm text-muted-foreground">Nothing due today or overdue.</p>}
          <div className="divide-y divide-border">{due.slice(0, SHOWN).map((l) => <LeadCard key={l.id} flat lead={l} onOpen={() => onOpen(l.id)} />)}</div>
          <div className="px-4 pb-2 md:py-3"><Link href="/follow-ups" className={seeAll}>See all follow-ups{due.length > SHOWN ? ` (${due.length} due)` : ''}</Link></div>
        </div>
      </div>
    </section>
  );
}
