'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { ActivityRow } from '@/components/leads/activity-row';
import { ACTIVITY_COLUMNS } from '@/components/leads/lead-timeline';
import type { Lead, LeadActivity } from '@/lib/leads/leads';
import { createClient } from '@/lib/supabase/client';

const SHOWN = 5;

export const seeAll = 'inline-flex min-h-11 shrink-0 items-center text-xs font-medium text-primary hover:underline md:min-h-0';

function Chip({ label, children }: { label: string; children: ReactNode }) {
  return <Link href="/activity" title={label} className="flex min-h-11 min-w-0 flex-wrap items-center gap-x-1.5 rounded-lg bg-muted px-2.5 py-1 text-xs text-muted-foreground hover:text-foreground md:min-h-8">{children}</Link>;
}

/** The latest few things done on leads. The database returns only activity on leads this person may see. */
export function RecentActivity({ leads, followed, onOpen }: {
  leads: Lead[] | null; followed: { today: number; total: number }; onOpen: (id: string) => void;
}) {
  const [rows, setRows] = useState<LeadActivity[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [changes, setChanges] = useState<{ total: number; today: number } | null>(null);
  const load = useCallback(async () => {
    const db = createClient();
    const [latest, counts] = await Promise.all([
      db.from('lead_activity').select(ACTIVITY_COLUMNS).order('created_at', { ascending: false }).order('id').limit(SHOWN),
      db.rpc('lead_change_counts'),
    ]);
    setFailed(!!latest.error);
    if (!latest.error) setRows((latest.data ?? []) as LeadActivity[]);
    if (counts.data) setChanges(counts.data as { total: number; today: number });
  }, []);
  // Leads refresh live, so their changes bring the activity up to date too.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { void load(); }, [load, leads]);

  return (
    <section aria-label="Recent activity" className="overflow-hidden rounded-xl border border-border bg-card">
      <div className="flex items-center justify-between gap-2 px-4 pt-2 md:pt-3"><h2 className="text-sm font-semibold">Recent activity</h2><Link href="/activity" className={seeAll}>View all</Link></div>
      <div className="grid grid-cols-2 gap-2 px-4 pt-1 pb-2 md:flex md:pt-2">
        <Chip label="Leads with a note, call, WhatsApp, follow-up date, status or stage update"><span>Followed up</span><span><b className="text-foreground tabular-nums">{leads ? followed.today : '…'}</b> today, {leads ? followed.total : '…'} total</span></Chip>
        <Chip label="Leads moved to another status or stage. Counted from 25 Dec 2026"><span>Status or stage changed</span><span><b className="text-foreground tabular-nums">{changes?.today ?? '…'}</b> today, {changes?.total ?? '…'} total</span></Chip>
      </div>
      {failed && !rows && <button className="min-h-11 px-4 text-sm text-destructive underline" onClick={() => void load()}>Could not load activity. Try again</button>}
      {!rows && !failed && <p className="px-4 pb-4 text-sm text-muted-foreground">Loading activity</p>}
      {rows?.length === 0 && <p className="px-4 pb-4 text-sm text-muted-foreground">No activity yet. Every save on a lead appears here.</p>}
      {!!rows?.length && <ul className="divide-y divide-border border-t border-border">{rows.map((a) => <ActivityRow key={a.id} activity={a} lead={leads?.find((l) => l.id === a.lead_id)} ready={!!leads} onOpen={() => onOpen(a.lead_id)} withDay />)}</ul>}
    </section>
  );
}
