'use client';

import { useState } from 'react';
import { Pick } from '@/components/leads/fields';
import { MarkAttendance, MemberDayRow } from '@/components/team/team-days';
import { useAuth } from '@/hooks/use-auth';
import { useLeads } from '@/hooks/use-leads';
import { useTeamDays } from '@/hooks/use-team-days';
import { formatDay } from '@/lib/ist';
import { memberDays } from '@/lib/team/days';

const DAYS = 31;

export default function AttendancePage() {
  const { accountRole } = useAuth();
  const { staff, isAdmin } = useLeads();
  const { data, failed, reload } = useTeamDays(DAYS);
  const [who, setWho] = useState('');
  const rows = data ? memberDays(data.attendance, data.usage, isAdmin ? staff : [], data.today).filter((r) => !who || r.userId === who) : [];
  return (
    <div className="mx-auto flex h-full w-full max-w-7xl flex-col gap-3">
      <div className="shrink-0"><h1 className="text-2xl font-bold tracking-tight">Attendance</h1>
        <p className="mt-1 text-sm text-muted-foreground">{isAdmin ? 'Today and the last month, for everyone.' : 'Your last month.'} Times are in India time. Time in CRM counts only while the CRM is open and in use.</p></div>
      {isAdmin && <Pick aria-label="Team member" className="w-52 shrink-0" value={who} onChange={(e) => setWho(e.target.value)}><option value="">Everyone</option>{staff.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Pick>}
      <div data-scroll className="min-h-40 flex-1 space-y-4 overflow-y-auto overscroll-contain">
        {accountRole && !isAdmin && <MarkAttendance onMarked={() => void reload()} />}
        {!data && <p className="text-sm text-muted-foreground">{failed ? 'Could not load attendance. Refresh the page.' : 'Loading attendance'}</p>}
        {data && !rows.length && <p className="py-10 text-center text-sm text-muted-foreground">Nothing recorded yet.</p>}
        {[...new Set(rows.map((r) => r.day))].map((day) => (
          <section key={day}><h2 className="mb-1.5 text-xs font-semibold text-muted-foreground">{day === data!.today ? `Today, ${formatDay(day)}` : formatDay(day)}</h2>
            <ul className="divide-y divide-border rounded-xl border border-border bg-card">{rows.filter((r) => r.day === day).map((r) => <MemberDayRow key={r.userId} row={r} />)}</ul></section>
        ))}
      </div>
    </div>
  );
}
