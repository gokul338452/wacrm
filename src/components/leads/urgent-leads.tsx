'use client';

import { LeadCard } from '@/components/leads/lead-card';
import { isUrgent, type Lead } from '@/lib/leads/leads';

/** Leads marked urgent, soonest first. Shows nothing when there are none. */
export function UrgentLeads({ leads, onOpen }: { leads: Lead[] | null; onOpen: (id: string) => void }) {
  const urgent = (leads ?? []).filter(isUrgent).sort((a, b) => (a.next_followup ?? '9').localeCompare(b.next_followup ?? '9'));
  if (!urgent.length) return null;
  return (
    <section aria-label="Urgent follow-up" className="overflow-hidden rounded-xl border-2 border-red-600 bg-card">
      <h2 className="bg-red-600 px-4 py-2.5 text-sm font-semibold text-white">Urgent follow-up ({urgent.length})</h2>
      <div className="divide-y divide-border">{urgent.map((l) => <LeadCard key={l.id} flat added lead={l} onOpen={() => onOpen(l.id)} />)}</div>
    </section>
  );
}
