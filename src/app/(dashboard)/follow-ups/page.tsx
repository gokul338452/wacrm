'use client';

import { useMemo, useState } from 'react';
import { LeadCard } from '@/components/leads/lead-card';
import { LeadDialog } from '@/components/leads/lead-dialog';
import { useLeads } from '@/hooks/use-leads';
import { dueOf, isUrgent, type Due } from '@/lib/leads/leads';
import { cn } from '@/lib/utils';

const TABS: { id: Due; label: string }[] = [
  { id: 'overdue', label: 'Overdue' }, { id: 'today', label: 'Today' }, { id: 'upcoming', label: 'Upcoming' }, { id: 'none', label: 'No date' },
];

export default function FollowUpsPage() {
  const { leads, failed, reload, sources, reasons, staff, isAdmin } = useLeads();
  const [picked, setPicked] = useState<Due | null>(null);
  const [limit, setLimit] = useState(50);
  const [openId, setOpenId] = useState<string | null>(null);
  const groups = useMemo(() => {
    const g: Record<Due, NonNullable<typeof leads>> = { overdue: [], today: [], upcoming: [], none: [] };
    for (const l of leads ?? []) { const d = l.deleted_at ? null : dueOf(l); if (d) g[d].push(l); }
    for (const d of ['overdue', 'today', 'upcoming'] as const) g[d].sort((a, b) => Number(isUrgent(b)) - Number(isUrgent(a)) || a.next_followup!.localeCompare(b.next_followup!));
    return g;
  }, [leads]);
  const tab = picked ?? (groups.overdue.length ? 'overdue' : 'today');
  const open = leads?.find((l) => l.id === openId);
  return (
    <div className="mx-auto flex h-full w-full max-w-7xl flex-col gap-3">
      <div className="shrink-0"><h1 className="text-2xl font-bold tracking-tight">Follow-ups</h1><p className="mt-1 text-sm text-muted-foreground">Leads to call back, by due date</p></div>
      <div className="flex shrink-0 gap-2 overflow-x-auto pb-1">
        {TABS.map((t) => <button key={t.id} type="button" aria-pressed={tab === t.id} onClick={() => { setPicked(t.id); setLimit(50); }}
          className={cn('min-h-11 shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-medium md:min-h-0 md:px-3', tab === t.id ? (t.id === 'overdue' ? 'border-red-600 bg-red-600 text-white' : 'border-primary bg-primary text-primary-foreground') : 'border-border bg-card text-muted-foreground')}>{t.label} {groups[t.id].length}</button>)}
      </div>
      <div data-scroll className="min-h-40 flex-1 overflow-y-auto overscroll-contain">
      {failed && !leads ? <button className="text-sm text-destructive underline" onClick={() => void reload()}>Could not load follow-ups. Try again</button>
        : !leads ? <p className="text-sm text-muted-foreground">Loading</p>
        : !groups[tab].length ? <p className="py-10 text-center text-sm text-muted-foreground">Nothing here.</p>
        : <div className="grid gap-2 xl:grid-cols-2">{groups[tab].slice(0, limit).map((l) => <LeadCard key={l.id} lead={l} reason={reasons.find((r) => r.id === l.lost_reason_id)?.name} owner={staff.find((s) => s.id === l.assigned_to)?.name ?? l.old_assignee ?? 'Unassigned'} onOpen={() => setOpenId(l.id)} />)}</div>}
      {groups[tab].length > limit && <button className="mt-3 min-h-11 text-sm text-primary underline" onClick={() => setLimit(limit + 50)}>Show more ({groups[tab].length - limit})</button>}
      </div>
      {open && <LeadDialog key={open.id} lead={open} leads={leads!} onClose={() => setOpenId(null)} onSaved={reload} sources={sources} reasons={reasons} staff={staff} isAdmin={isAdmin} />}
    </div>
  );
}
