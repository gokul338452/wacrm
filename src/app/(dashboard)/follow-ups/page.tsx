'use client';

import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { LeadCard } from '@/components/leads/lead-card';
import { LeadDialog } from '@/components/leads/lead-dialog';
import { useLeads } from '@/hooks/use-leads';
import { useNow } from '@/hooks/use-now';
import { dueOf, type Due } from '@/lib/leads/leads';
import { cn } from '@/lib/utils';

const TABS: { id: Due; label: string }[] = [
  { id: 'overdue', label: 'Overdue' }, { id: 'urgent', label: 'Urgent' }, { id: 'today', label: 'Later today' }, { id: 'upcoming', label: 'Upcoming' }, { id: 'called', label: 'Called, set next date' }, { id: 'none', label: 'No date' },
];

function FollowUps() {
  const params = useSearchParams();
  const now = useNow();
  const { leads, failed, reload, sources, reasons, staff, isAdmin } = useLeads();
  const [picked, setPicked] = useState<Due | null>(TABS.find((t) => t.id === params.get('tab'))?.id ?? null);
  const [limit, setLimit] = useState(50);
  const [openId, setOpenId] = useState<string | null>(null);
  const groups: Record<Due, NonNullable<typeof leads>> = { overdue: [], urgent: [], today: [], upcoming: [], called: [], none: [] };
  for (const l of leads ?? []) { const d = dueOf(l, now); if (d) groups[d].push(l); }
  for (const d of ['overdue', 'urgent', 'today', 'upcoming', 'called'] as const) groups[d].sort((a, b) => a.next_followup!.localeCompare(b.next_followup!));
  const tab = picked ?? (groups.overdue.length ? 'overdue' : groups.urgent.length ? 'urgent' : 'today');
  const open = leads?.find((l) => l.id === openId);
  return (
    <div className="mx-auto flex h-full w-full max-w-7xl flex-col gap-3">
      <div className="shrink-0"><h1 className="text-2xl font-bold tracking-tight">Follow-ups</h1><p className="mt-1 text-sm text-muted-foreground">Leads to call back, by due date</p></div>
      <div className="flex shrink-0 gap-2 overflow-x-auto pb-1">
        {TABS.map((t) => <button key={t.id} type="button" aria-pressed={tab === t.id} onClick={() => { setPicked(t.id); setLimit(50); }}
          className={cn('min-h-11 shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-medium md:min-h-0 md:px-3', tab === t.id ? (t.id === 'overdue' ? 'border-red-900 bg-red-900 text-white' : t.id === 'urgent' ? 'border-red-600 bg-red-600 text-white' : 'border-primary bg-primary text-primary-foreground') : 'border-border bg-card text-muted-foreground')}>{t.label} {groups[t.id].length}</button>)}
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

export default function FollowUpsPage() {
  return <Suspense fallback={null}><FollowUps /></Suspense>;
}
