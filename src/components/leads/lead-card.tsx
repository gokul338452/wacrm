'use client';

import { MessageCircle, Phone } from 'lucide-react';
import { MoreButton, useExpand } from '@/components/ui/expandable';
import { cn } from '@/lib/utils';
import { logContact } from '@/hooks/use-leads';
import { useNow } from '@/hooks/use-now';
import { formatTime, istTime } from '@/lib/ist';
import { STAGES, dueOf, formatDate, isLatest, stageOf, statusOf, type Lead } from '@/lib/leads/leads';
import { dialNumber } from '@/lib/leads/phone';

const DUE_LABEL = { overdue: 'Overdue, ', urgent: 'Urgent, ', upcoming: '', called: 'Called, set next date. Was ' };

/** Tap the card for the lead, More for text that does not fit. `flat` is for a list inside another card, `added` shows the date it came in. */
export function LeadCard({ lead, onOpen, owner, reason, flat, added, contact }: {
  lead: Lead; onOpen: () => void; owner?: string; reason?: string; flat?: boolean; added?: boolean; contact?: string;
}) {
  const s = statusOf(lead.status);
  const now = useNow();
  const due = dueOf(lead, now);
  const at = stageOf(lead);
  const stage = at ? STAGES[at]?.label : reason;
  const name = lead.name || 'No name';
  const about = [lead.phone, lead.course, lead.university].filter(Boolean).join(' · ');
  const admission = lead.status === 'admission_done' ? `Admission by ${lead.admission_by_name ?? 'not recorded'}` : '';
  const { ref, open, canExpand, toggle } = useExpand<HTMLDivElement>([name, about, stage, admission, owner].join());
  const cut = open ? '[overflow-wrap:anywhere]' : 'truncate';
  const iconBtn = 'relative flex size-11 shrink-0 items-center justify-center rounded-full border border-border bg-card text-primary hover:bg-muted md:size-9';
  return (
    <div className={cn('relative flex min-w-0 items-center gap-2', flat ? 'px-4 py-2.5 hover:bg-muted/60' : 'rounded-xl border border-border bg-card p-3', lead.disabled && 'opacity-60')}>
      <button type="button" onClick={onOpen} aria-label={`Open ${lead.name || lead.phone}`} title={`${name}\n${about}`} className="absolute inset-0 rounded-[inherit] outline-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset" />
      <div ref={ref} className="pointer-events-none relative min-w-0 flex-1">
        <span data-clamp className={cn('block text-sm font-semibold text-foreground', cut)}>{name}</span>
        <span data-clamp className={cn('block text-xs text-muted-foreground', cut)}>{about}</span>
        <span className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-2 py-0.5 text-foreground"><i className={cn('size-1.5 rounded-full', s.dot)} />{s.label}</span>
          {stage && <span data-clamp className={cn('max-w-full rounded-full bg-primary/10 px-2 py-0.5 text-primary', cut)}>{stage}</span>}
          {isLatest(lead, now) && <span className="rounded-full bg-green-700 px-2 py-0.5 font-semibold text-white">New</span>}
          {added && <span className="text-foreground">Added {formatDate(lead.created_at)}</span>}
          {due && due !== 'none' && <span className={cn('rounded-full px-2 py-0.5', due === 'overdue' ? 'bg-red-900 font-semibold text-white' : due === 'urgent' ? 'bg-red-600 font-semibold text-white' : 'bg-muted text-muted-foreground')}>
            {due === 'today' ? `Today, ${formatTime(istTime(lead.next_followup!))}` : `${DUE_LABEL[due]}${formatDate(lead.next_followup, true)}`}</span>}
          {lead.disabled && <span className="rounded-full bg-muted px-2 py-0.5 text-muted-foreground">Disabled</span>}
          {admission && <span data-clamp className={cn('max-w-full text-foreground', cut)}>{admission}</span>}
          {owner && <span data-clamp className={cn('max-w-full text-muted-foreground', cut)}>{owner}</span>}
          {contact && <span className="w-full font-medium text-green-700 dark:text-green-400">{contact}</span>}
          {canExpand && <MoreButton open={open} onClick={toggle} className="pointer-events-auto" />}
        </span>
      </div>
      <a href={`tel:+${dialNumber(lead.phone)}`} onClick={() => logContact(lead.id, 'call')} aria-label={`Call ${lead.name || lead.phone}`} className={iconBtn}><Phone className="size-4" /></a>
      <a href={`https://wa.me/${dialNumber(lead.phone)}`} onClick={() => logContact(lead.id, 'whatsapp')} target="_blank" rel="noreferrer" aria-label={`WhatsApp ${lead.name || lead.phone}`} className={iconBtn}><MessageCircle className="size-4" /></a>
    </div>
  );
}
