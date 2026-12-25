'use client';

import Link from 'next/link';
import { useState } from 'react';
import { LeadCard } from '@/components/leads/lead-card';
import { LeadDialog } from '@/components/leads/lead-dialog';
import { useAuth } from '@/hooks/use-auth';
import { useLeads } from '@/hooks/use-leads';
import { STATUSES, dueOf } from '@/lib/leads/leads';
import { cn } from '@/lib/utils';

export function LeadsOverview() {
  const { profile } = useAuth();
  const { leads, failed, reload, sources, reasons, staff, isAdmin } = useLeads();
  const [openId, setOpenId] = useState<string | null>(null);
  const live = (leads ?? []).filter((l) => !l.deleted_at);
  const overdue = live.filter((l) => dueOf(l) === 'overdue');
  const due = [...overdue, ...live.filter((l) => dueOf(l) === 'today')].sort((a, b) => a.next_followup!.localeCompare(b.next_followup!));
  const n = (x: number) => (leads ? x : '…');
  const tiles = [{ id: '', label: 'Total Leads', dot: 'bg-primary', count: live.length }, ...STATUSES.map((s) => ({ ...s, count: live.filter((l) => l.status === s.id).length }))];
  const open = leads?.find((l) => l.id === openId);
  return (
    <section className="space-y-4">
      <h1 className="text-2xl font-bold tracking-tight">Hi, {profile?.full_name?.trim().split(/\s+/)[0] || 'there'}</h1>
      {failed && !leads && <button className="text-sm text-destructive underline" onClick={() => void reload()}>Could not load leads. Try again</button>}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 2xl:grid-cols-6">
        {tiles.map((t) => (
          <Link key={t.id} href={t.id ? `/leads?status=${t.id}` : '/leads'} className="rounded-xl border border-border bg-card p-4 transition-colors hover:border-primary">
            <span className="flex items-center gap-2 text-xs text-muted-foreground"><i className={cn('size-2 rounded-full', t.dot)} />{t.label}</span>
            <span className="mt-1 block text-2xl font-bold tabular-nums">{n(t.count)}</span>
            {t.id && live.length > 0 && <span className="text-xs text-muted-foreground">{Math.round((t.count / live.length) * 100)}% of leads</span>}
          </Link>
        ))}
      </div>
      <Link href="/follow-ups" className={cn('flex items-center justify-between rounded-xl border p-4', overdue.length ? 'border-red-600/50 bg-red-500/10 text-red-600 dark:text-red-400' : 'border-emerald-600/50 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400')}>
        <span><span className="block text-sm font-semibold">Overdue Tasks</span><span className="text-xs">{overdue.length ? 'Follow-up date passed · tap to open' : 'No overdue tasks'}</span></span>
        <span className="text-2xl font-bold tabular-nums">{n(overdue.length)}</span>
      </Link>
      {due.length > 0 && (
        <div className="space-y-2">
          <h2 className="text-sm font-semibold">Follow-ups due today or overdue</h2>
          <div className="grid gap-2 xl:grid-cols-2">{due.slice(0, 10).map((l) => <LeadCard key={l.id} lead={l} onOpen={() => setOpenId(l.id)} />)}</div>
        </div>
      )}
      {open && <LeadDialog key={open.id} lead={open} onClose={() => setOpenId(null)} onSaved={reload} sources={sources} reasons={reasons} staff={staff} isAdmin={isAdmin} />}
    </section>
  );
}
