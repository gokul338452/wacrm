'use client';

import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { LeadCard } from '@/components/leads/lead-card';
import { LeadDialog } from '@/components/leads/lead-dialog';
import { useLeads } from '@/hooks/use-leads';
import { useNow } from '@/hooks/use-now';
import { formatTime, istDay, istMoment, istTime } from '@/lib/ist';
import { dueOf, formatLength, type Due, type LeadActivity } from '@/lib/leads/leads';
import { createClient } from '@/lib/supabase/client';
import { cn } from '@/lib/utils';

type Tab = Due | 'done';
const TABS: { id: Tab; label: string }[] = [
  { id: 'overdue', label: 'Overdue' }, { id: 'urgent', label: 'Urgent' }, { id: 'today', label: 'Later today' }, { id: 'done', label: 'Done today' }, { id: 'upcoming', label: 'Upcoming' }, { id: 'called', label: 'Called, set next date' }, { id: 'none', label: 'No date' },
];

function FollowUps() {
  const params = useSearchParams();
  const now = useNow();
  const { leads, failed, reload, sources, reasons, staff, isAdmin } = useLeads();
  const [picked, setPicked] = useState<Tab | null>(TABS.find((t) => t.id === params.get('tab'))?.id ?? null);
  const [limit, setLimit] = useState(50);
  const [openId, setOpenId] = useState<string | null>(null);
  const day = istDay(now);
  // Calls and WhatsApp messages started today, newest first. Leads refresh live, so this does too.
  const [contacts, setContacts] = useState<LeadActivity[]>([]);
  useEffect(() => {
    void createClient().from('lead_activity').select('id,lead_id,action,details,actor_name,created_at').in('action', ['call_opened', 'whatsapp_opened'])
      .gte('created_at', istMoment(day)).order('created_at', { ascending: false }).limit(1000).then(({ data }) => { if (data) setContacts(data as LeadActivity[]); });
  }, [day, leads]);
  const calls = contacts.filter((c) => c.action === 'call_opened');
  const people = (rows: LeadActivity[]) => new Set(rows.map((r) => r.lead_id)).size;
  const contactLine = (id: string) => {
    const c = contacts.find((x) => x.lead_id === id && x.action === 'call_opened') ?? contacts.find((x) => x.lead_id === id);
    if (!c) return 'Updated today, no call from the CRM';
    return `${c.action === 'call_opened' ? 'Called' : 'WhatsApp'} ${formatTime(istTime(c.created_at))} by ${c.actor_name ?? 'Unknown'}${c.details?.seconds ? `, back after ${formatLength(c.details.seconds)}` : ''}`;
  };
  const groups: Record<Tab, NonNullable<typeof leads>> = { done: [], overdue: [], urgent: [], today: [], upcoming: [], called: [], none: [] };
  for (const l of leads ?? []) { const d = dueOf(l, now); if (d) groups[d].push(l); if (!l.deleted_at && l.last_followup_at && istDay(l.last_followup_at) === day) groups.done.push(l); }
  groups.done.sort((a, b) => b.last_followup_at!.localeCompare(a.last_followup_at!));
  for (const d of ['overdue', 'urgent', 'today', 'upcoming', 'called'] as const) groups[d].sort((a, b) => a.next_followup!.localeCompare(b.next_followup!));
  const tab = picked ?? (groups.overdue.length ? 'overdue' : groups.urgent.length ? 'urgent' : 'today');
  const open = leads?.find((l) => l.id === openId);
  return (
    <div className="mx-auto flex h-full w-full max-w-7xl flex-col gap-3">
      <div className="shrink-0"><h1 className="text-2xl font-bold tracking-tight">Follow-ups</h1><p className="mt-1 text-sm text-muted-foreground">Leads to call back, by due date</p></div>
      <div className="flex shrink-0 gap-2 overflow-x-auto pb-1">
        {TABS.map((t) => <button key={t.id} type="button" aria-pressed={tab === t.id} onClick={() => { setPicked(t.id); setLimit(50); }}
          className={cn('min-h-11 shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-medium md:min-h-0 md:px-3', tab === t.id ? (t.id === 'overdue' ? 'border-red-900 bg-red-900 text-white' : t.id === 'urgent' ? 'border-red-600 bg-red-600 text-white' : t.id === 'done' ? 'border-green-700 bg-green-700 text-white' : 'border-primary bg-primary text-primary-foreground') : 'border-border bg-card text-muted-foreground')}>{t.label} {groups[t.id].length}</button>)}
      </div>
      {tab === 'done' && leads && <p className="shrink-0 text-sm"><b>{people(calls)} people called</b> today ({calls.length} calls), {people(contacts.filter((c) => c.action === 'whatsapp_opened'))} on WhatsApp</p>}
      <div data-scroll className="min-h-40 flex-1 overflow-y-auto overscroll-contain">
      {failed && !leads ? <button className="text-sm text-destructive underline" onClick={() => void reload()}>Could not load follow-ups. Try again</button>
        : !leads ? <p className="text-sm text-muted-foreground">Loading</p>
        : !groups[tab].length ? <p className="py-10 text-center text-sm text-muted-foreground">Nothing here.</p>
        : <div className="grid gap-2 xl:grid-cols-2">{groups[tab].slice(0, limit).map((l) => <LeadCard key={l.id} lead={l} contact={tab === 'done' ? contactLine(l.id) : undefined} reason={reasons.find((r) => r.id === l.lost_reason_id)?.name} owner={staff.find((s) => s.id === l.assigned_to)?.name ?? l.old_assignee ?? 'Unassigned'} onOpen={() => setOpenId(l.id)} />)}</div>}
      {groups[tab].length > limit && <button className="mt-3 min-h-11 text-sm text-primary underline" onClick={() => setLimit(limit + 50)}>Show more ({groups[tab].length - limit})</button>}
      </div>
      {open && <LeadDialog key={open.id} lead={open} leads={leads!} onClose={() => setOpenId(null)} onSaved={reload} sources={sources} reasons={reasons} staff={staff} isAdmin={isAdmin} />}
    </div>
  );
}

export default function FollowUpsPage() {
  return <Suspense fallback={null}><FollowUps /></Suspense>;
}
