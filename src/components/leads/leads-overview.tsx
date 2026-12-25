'use client';

import Link from 'next/link';
import { useEffect, useState, type ReactNode } from 'react';
import { LeadCard } from '@/components/leads/lead-card';
import { LeadDialog } from '@/components/leads/lead-dialog';
import { MarkAttendance, TeamToday } from '@/components/team/team-days';
import { useAuth } from '@/hooks/use-auth';
import { useLeads } from '@/hooks/use-leads';
import { istDay } from '@/lib/ist';
import { STATUSES, boardColumns, dueOf } from '@/lib/leads/leads';
import { createClient } from '@/lib/supabase/client';
import { cn } from '@/lib/utils';

const box = 'rounded-xl border border-border bg-card p-4';

function Panel({ title, href, link, children }: { title: string; href?: string; link?: string; children: ReactNode }) {
  return (
    <section className={box}>
      <div className="mb-3 flex items-center justify-between gap-2"><h2 className="text-sm font-semibold">{title}</h2>{href && <Link href={href} className="text-xs text-primary hover:underline">{link}</Link>}</div>
      {children}
    </section>
  );
}
function TodayTotal({ title, hint, today, total, href }: { title: string; hint: string; today: ReactNode; total: ReactNode; href: string }) {
  return (
    <Link href={href} className={cn(box, 'transition-colors hover:border-primary')}>
      <span className="block text-sm font-semibold">{title}</span>
      <span className="mt-2 flex gap-6">
        <span><span className="block text-2xl font-bold tabular-nums">{today}</span><span className="text-xs text-muted-foreground">Today</span></span>
        <span><span className="block text-2xl font-bold tabular-nums">{total}</span><span className="text-xs text-muted-foreground">Total</span></span>
      </span>
      <span className="mt-2 block text-xs text-muted-foreground">{hint}</span>
    </Link>
  );
}

export function LeadsOverview() {
  const { profile, accountRole } = useAuth();
  const { leads, failed, reload, sources, reasons, staff, isAdmin } = useLeads();
  const [openId, setOpenId] = useState<string | null>(null);
  const [changes, setChanges] = useState<{ total: number; today: number } | null>(null);
  useEffect(() => {
    if (!leads) return;
    void createClient().rpc('lead_change_counts').then(({ data }) => { if (data) setChanges(data as { total: number; today: number }); });
  }, [leads]);

  const live = (leads ?? []).filter((l) => !l.deleted_at);
  const overdue = live.filter((l) => dueOf(l) === 'overdue');
  const today = live.filter((l) => dueOf(l) === 'today');
  const due = [...overdue, ...today].sort((a, b) => a.next_followup!.localeCompare(b.next_followup!));
  const followed = live.filter((l) => l.last_followup_at);
  const admissions = Object.entries(live.filter((l) => l.status === 'admission_done').reduce<Record<string, number>>((n, l) => {
    const name = l.admission_by_name ?? 'Not recorded';
    return { ...n, [name]: (n[name] ?? 0) + 1 };
  }, {})).sort((a, b) => Number(a[0] === 'Not recorded') - Number(b[0] === 'Not recorded') || b[1] - a[1]);
  const n = (x: number) => (leads ? x : '…');
  const tiles = [{ id: '', label: 'Total Leads', dot: 'bg-primary', count: live.length }, ...STATUSES.map((s) => ({ ...s, count: live.filter((l) => l.status === s.id).length }))];
  const open = leads?.find((l) => l.id === openId);
  return (
    <section className="space-y-4">
      <h1 className="text-2xl font-bold tracking-tight">Hi, {profile?.full_name?.trim().split(/\s+/)[0] || 'there'}</h1>
      {accountRole && !isAdmin && <MarkAttendance />}
      {failed && !leads && <button className="text-sm text-destructive underline" onClick={() => void reload()}>Could not load leads. Try again</button>}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 2xl:grid-cols-6">
        {tiles.map((t) => (
          <Link key={t.id} href={t.id ? `/leads?status=${t.id}` : '/leads'} className={cn(box, 'transition-colors hover:border-primary')}>
            <span className="flex items-center gap-2 text-xs text-muted-foreground"><i className={cn('size-2 rounded-full', t.dot)} />{t.label}</span>
            <span className="mt-1 block text-2xl font-bold tabular-nums">{n(t.count)}</span>
            {t.id && live.length > 0 && <span className="text-xs text-muted-foreground">{Math.round((t.count / live.length) * 100)}% of leads</span>}
          </Link>
        ))}
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Link href="/follow-ups" className={cn('rounded-xl border p-4', overdue.length ? 'border-red-600/50 bg-red-500/10 text-red-600 dark:text-red-400' : 'border-emerald-600/50 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400')}>
          <span className="block text-sm font-semibold">Overdue follow-ups</span>
          <span className="mt-2 block text-2xl font-bold tabular-nums">{n(overdue.length)}</span>
          <span className="text-xs">{overdue.length ? 'The follow-up date has passed' : 'Nothing overdue'}</span>
        </Link>
        <Link href="/follow-ups" className={cn(box, 'transition-colors hover:border-primary')}>
          <span className="block text-sm font-semibold">Follow-ups today</span>
          <span className="mt-2 block text-2xl font-bold tabular-nums">{n(today.length)}</span>
          <span className="text-xs text-muted-foreground">Due today, India time</span>
        </Link>
        <TodayTotal title="Followed up" href="/activity" today={n(followed.filter((l) => istDay(l.last_followup_at!) === istDay()).length)} total={n(followed.length)}
          hint="Leads with a note, call, WhatsApp, follow-up date, status or stage update" />
        <TodayTotal title="Status or stage changed" href="/activity" today={changes?.today ?? '…'} total={changes?.total ?? '…'}
          hint="Leads moved to another status or stage. Counted from 25 Dec 2026" />
      </div>
      <div className="grid gap-3 xl:grid-cols-[2fr_1fr]">
        <Panel title="Pipeline stages" href="/pipelines" link="Open pipeline">
          <ul className="grid gap-x-6 gap-y-1.5 text-sm sm:grid-cols-2">
            {boardColumns(live).map((c) => (
              <li key={c.id} className={cn('flex justify-between gap-2', c.id === 'converted' ? 'font-semibold' : !c.leads.length && 'text-muted-foreground')}><span>{c.label}</span><span className="tabular-nums">{n(c.leads.length)}</span></li>
            ))}
          </ul>
        </Panel>
        <Panel title="Admissions by person" href="/leads?stage=converted" link="See leads">
          {!admissions.length && <p className="text-sm text-muted-foreground">{leads ? 'No admissions yet.' : 'Loading'}</p>}
          <ul className="space-y-1.5 text-sm">{admissions.map(([name, count]) => <li key={name} className={cn('flex justify-between gap-2', name === 'Not recorded' && 'text-muted-foreground')}><span className="truncate">{name}</span><span className="font-semibold tabular-nums">{count}</span></li>)}</ul>
        </Panel>
      </div>
      {isAdmin && <Panel title="Team today" href="/attendance" link="See attendance"><TeamToday staff={staff} /></Panel>}
      {due.length > 0 && (
        <div className="space-y-2">
          <h2 className="text-sm font-semibold">Follow-ups due today or overdue</h2>
          <div className="grid gap-2 xl:grid-cols-2">{due.slice(0, 10).map((l) => <LeadCard key={l.id} lead={l} onOpen={() => setOpenId(l.id)} />)}</div>
        </div>
      )}
      {open && <LeadDialog key={open.id} lead={open} leads={leads!} onClose={() => setOpenId(null)} onSaved={reload} sources={sources} reasons={reasons} staff={staff} isAdmin={isAdmin} />}
    </section>
  );
}
