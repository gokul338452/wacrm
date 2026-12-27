'use client';

import Link from 'next/link';
import { LeadCard } from '@/components/leads/lead-card';
import { seeAll } from '@/components/leads/recent-activity';
import { LATEST_DAYS, isLatest, type Lead } from '@/lib/leads/leads';

const SHOWN = 5;

/** New leads still to be followed up, newest first (the order they are loaded in). */
export function LatestLeads({ leads, onOpen }: { leads: Lead[] | null; onOpen: (id: string) => void }) {
  const latest = (leads ?? []).filter((l) => isLatest(l));
  return (
    <section aria-label="Latest leads" className="overflow-hidden rounded-xl border border-border bg-card">
      <div className="flex items-center justify-between gap-2 px-4 py-2 md:py-3">
        <h2 className="min-w-0 text-sm font-semibold">Latest leads <span className="font-normal text-muted-foreground">to follow up, last {LATEST_DAYS} days</span></h2>
        <Link href="/leads?status=latest" className={seeAll}>See all{leads ? ` (${latest.length})` : ''}</Link>
      </div>
      {!latest.length && <p className="px-4 pb-3 text-sm text-muted-foreground">{leads ? `No new leads to follow up in the last ${LATEST_DAYS} days.` : 'Loading leads'}</p>}
      <div className="divide-y divide-border">{latest.slice(0, SHOWN).map((l) => <LeadCard key={l.id} flat added lead={l} onOpen={() => onOpen(l.id)} />)}</div>
    </section>
  );
}
