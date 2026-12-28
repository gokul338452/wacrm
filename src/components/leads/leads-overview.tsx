'use client';

import Link from 'next/link';
import { useState } from 'react';
import { LatestLeads } from '@/components/leads/latest-leads';
import { LeadDialog } from '@/components/leads/lead-dialog';
import { RecentActivity, seeAll } from '@/components/leads/recent-activity';
import { UrgentLeads } from '@/components/leads/urgent-leads';
import { TodayCard } from '@/components/leads/today-card';
import { Ring, percent } from '@/components/ui/ring';
import { useAuth } from '@/hooks/use-auth';
import { useLeads } from '@/hooks/use-leads';
import { greetingFor } from '@/lib/leads/permissions';
import { istDay } from '@/lib/ist';
import { STATUSES, boardColumns, statusOf, type LeadStatus } from '@/lib/leads/leads';
import { cn } from '@/lib/utils';

const box = 'rounded-xl border border-border bg-card';
const MAIN: { id: LeadStatus; color: string }[] = [
  { id: 'interested', color: 'text-blue-500' }, { id: 'follow_up', color: 'text-amber-500' }, { id: 'admission_done', color: 'text-emerald-500' },
];
const REST = STATUSES.filter((s) => !MAIN.some((m) => m.id === s.id));

export function LeadsOverview() {
  const { profile, profileLoading } = useAuth();
  const { leads, failed, reload, sources, reasons, staff, isAdmin } = useLeads();
  const [openId, setOpenId] = useState<string | null>(null);
  const [allStages, setAllStages] = useState(false);

  const live = (leads ?? []).filter((l) => !l.deleted_at);
  const total = live.length;
  const count = (id: LeadStatus) => live.filter((l) => l.status === id).length;
  const n = (x: number) => (leads ? x : '…');
  const followed = live.filter((l) => l.last_followup_at);
  const admissions = Object.entries(live.filter((l) => l.status === 'admission_done').reduce<Record<string, number>>((sum, l) => {
    const name = l.admission_by_name ?? 'Not recorded';
    return { ...sum, [name]: (sum[name] ?? 0) + 1 };
  }, {})).sort((a, b) => Number(a[0] === 'Not recorded') - Number(b[0] === 'Not recorded') || b[1] - a[1]);
  const columns = boardColumns(live);
  const stages = allStages ? columns : columns.filter((c) => c.leads.length || c.id === 'converted');
  const hidden = columns.length - columns.filter((c) => c.leads.length || c.id === 'converted').length;
  const open = leads?.find((l) => l.id === openId);
  const tile = 'flex min-w-0 items-center justify-between gap-2 rounded-lg border border-border bg-card-2 p-3 transition-colors hover:border-primary';

  return (
    <section className="mx-auto w-full max-w-7xl space-y-4">
      <h1 className="truncate text-xl font-bold tracking-tight md:text-2xl">{profileLoading ? 'Hi' : greetingFor(profile?.full_name)}</h1>
      {failed && !leads && <button className="min-h-11 text-sm text-destructive underline" onClick={() => void reload()}>Could not load leads. Try again</button>}

      <UrgentLeads leads={leads} onOpen={setOpenId} />
      {(leads || !failed) && <LatestLeads leads={leads} onOpen={setOpenId} />}

      <section aria-label="Leads" className={cn(box, 'p-3')}>
        <div className="grid grid-cols-2 gap-2 lg:grid-cols-4 lg:gap-3">
          <Link href="/leads" className={tile}>
            <span className="min-w-0"><span className="block text-xs text-muted-foreground">Total Leads</span><span className="block text-3xl font-bold tabular-nums">{n(total)}</span></span>
          </Link>
          {MAIN.map(({ id, color }) => (
            <Link key={id} href={`/leads?status=${id}`} className={tile}>
              <span className="min-w-0"><span className="block text-xs text-muted-foreground">{statusOf(id).label}</span><span className="block text-2xl font-bold tabular-nums">{n(count(id))}</span></span>
              <Ring part={count(id)} total={total} color={color} label={`${percent(count(id), total)} of all leads`} center={leads ? undefined : '…'} className="size-12 sm:size-14" />
            </Link>
          ))}
        </div>
        <div className="mt-2 grid grid-cols-2 gap-2 lg:mt-3 lg:gap-3">
          {REST.map((s) => (
            <Link key={s.id} href={`/leads?status=${s.id}`} className="flex min-h-11 min-w-0 flex-wrap items-center gap-x-2 rounded-lg bg-muted px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground">
              <i className={cn('size-2 shrink-0 rounded-full', s.dot)} />{s.label}
              <span className="ml-auto tabular-nums"><b className="text-sm text-foreground">{n(count(s.id))}</b>{leads && ` (${percent(count(s.id), total)})`}</span>
            </Link>
          ))}
        </div>
      </section>

      <RecentActivity leads={leads} onOpen={setOpenId}
        followed={{ today: followed.filter((l) => istDay(l.last_followup_at!) === istDay()).length, total: followed.length }} />

      <TodayCard leads={leads} staff={staff} isAdmin={isAdmin} onOpen={setOpenId} />

      <div className="grid items-start gap-4 lg:grid-cols-[2fr_1fr]">
        <section aria-label="Pipeline stages" className={cn(box, 'min-w-0 px-4 py-3')}>
          <div className="flex items-center justify-between gap-2"><h2 className="text-sm font-semibold">Pipeline stages</h2><Link href="/pipelines" className={seeAll}>Open pipeline</Link></div>
          <ul className="mt-1 grid grid-cols-2 gap-x-4 gap-y-1.5 text-sm md:mt-2 md:grid-cols-3">
            {stages.map((c) => (
              <li key={c.id} className={cn('flex min-w-0 justify-between gap-2', c.id === 'converted' ? 'font-semibold' : !c.leads.length && 'text-muted-foreground')}><span className="truncate" title={c.label}>{c.label}</span><span className="tabular-nums">{n(c.leads.length)}</span></li>
            ))}
          </ul>
          {leads && hidden > 0 && <button type="button" aria-expanded={allStages} onClick={() => setAllStages(!allStages)} className={cn(seeAll, 'md:mt-2')}>{allStages ? 'Hide empty stages' : `Show ${hidden} empty ${hidden === 1 ? 'stage' : 'stages'}`}</button>}
        </section>
        <section aria-label="Admissions by person" className={cn(box, 'min-w-0 px-4 py-3')}>
          <div className="flex items-center justify-between gap-2"><h2 className="text-sm font-semibold">Admissions by person</h2><Link href="/leads?stage=converted" className={seeAll}>See leads</Link></div>
          {!admissions.length && <p className="mt-1 text-sm text-muted-foreground">{leads ? 'No admissions yet.' : 'Loading'}</p>}
          <ul className="mt-1 space-y-1.5 text-sm md:mt-2">{admissions.map(([name, sum]) => <li key={name} className={cn('flex min-w-0 justify-between gap-2', name === 'Not recorded' && 'text-muted-foreground')}><span className="truncate" title={name}>{name}</span><span className="font-semibold tabular-nums">{sum}</span></li>)}</ul>
        </section>
      </div>
      {open && <LeadDialog key={open.id} lead={open} leads={leads!} onClose={() => setOpenId(null)} onSaved={reload} sources={sources} reasons={reasons} staff={staff} isAdmin={isAdmin} />}
    </section>
  );
}
