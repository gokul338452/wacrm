import { MessageCircle, Phone } from 'lucide-react';
import { cn } from '@/lib/utils';
import { STAGES, dialNumber, dueOf, formatDate, statusOf, type Lead } from '@/lib/leads/leads';

export function LeadCard({ lead, onOpen, owner, reason, compact }: {
  lead: Lead; onOpen: () => void; owner?: string; reason?: string; compact?: boolean;
}) {
  const s = statusOf(lead.status);
  const due = dueOf(lead);
  const stage = lead.stage ? STAGES[lead.stage]?.label : reason;
  const iconBtn = 'flex size-9 shrink-0 items-center justify-center rounded-full border border-border text-primary hover:bg-muted';
  return (
    <div className={cn('flex items-center gap-2 rounded-xl border border-border bg-card p-3', lead.disabled && 'opacity-60')}>
      <button type="button" onClick={onOpen} className="min-w-0 flex-1 text-left">
        <span className="block truncate text-sm font-semibold text-foreground">{lead.name || 'No name'}</span>
        <span className="block truncate text-xs text-muted-foreground">{lead.phone}{lead.course ? ` · ${lead.course}` : ''}{lead.university ? ` · ${lead.university}` : ''}</span>
        <span className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px]">
          {!compact && <span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-2 py-0.5 text-foreground"><i className={cn('size-1.5 rounded-full', s.dot)} />{s.label}</span>}
          {stage && <span className="rounded-full bg-primary/10 px-2 py-0.5 text-primary">{stage}</span>}
          {due && due !== 'none' && <span className={cn('rounded-full px-2 py-0.5', due === 'overdue' ? 'bg-destructive/10 text-destructive' : 'bg-muted text-muted-foreground')}>{due === 'overdue' ? 'Overdue ' : due === 'today' ? 'Today ' : ''}{formatDate(lead.next_followup)}</span>}
          {lead.disabled && <span className="rounded-full bg-muted px-2 py-0.5 text-muted-foreground">Disabled</span>}
          {owner && <span className="text-muted-foreground">{owner}</span>}
        </span>
      </button>
      {!compact && <>
        <a href={`tel:+${dialNumber(lead.phone)}`} aria-label={`Call ${lead.name || lead.phone}`} className={iconBtn}><Phone className="size-4" /></a>
        <a href={`https://wa.me/${dialNumber(lead.phone)}`} target="_blank" rel="noreferrer" aria-label={`WhatsApp ${lead.name || lead.phone}`} className={iconBtn}><MessageCircle className="size-4" /></a>
      </>}
    </div>
  );
}
