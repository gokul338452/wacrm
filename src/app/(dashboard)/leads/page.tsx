'use client';

import { Suspense, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Plus } from 'lucide-react';
import { Pick } from '@/components/leads/fields';
import { LeadCard } from '@/components/leads/lead-card';
import { LeadDialog } from '@/components/leads/lead-dialog';
import { NewLeadDialog } from '@/components/leads/new-lead-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/hooks/use-auth';
import { useLeads } from '@/hooks/use-leads';
import { canAddLead } from '@/lib/leads/permissions';
import { STAGES, STATUSES, isLatest, stageOf, stagesFor, type Lead, type LeadStatus } from '@/lib/leads/leads';
import { cn } from '@/lib/utils';

const PAGE = 50;

function Leads() {
  const params = useSearchParams();
  const { accountRole } = useAuth();
  const { leads, failed, reload, sources, reasons, staff, isAdmin } = useLeads();
  const [status, setStatus] = useState(params.get('status') ?? '');
  const [stage, setStage] = useState(params.get('stage') ?? '');
  const [q, setQ] = useState('');
  // Trash opens from Settings, for admins only.
  const [leftTrash, setLeftTrash] = useState(false);
  const trash = isAdmin && !leftTrash && params.get('view') === 'trash';
  const [limit, setLimit] = useState(PAGE);
  const [openId, setOpenId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);

  const found = useMemo(() => {
    const t = q.trim().toLowerCase();
    const digits = t.replace(/\D/g, '');
    return (leads ?? []).filter((l) =>
      !!l.deleted_at === trash && (!t || [l.name, l.course, l.university, l.location, l.email].some((x) => x?.toLowerCase().includes(t)) || (digits.length > 2 && (l.phone + ' ' + (l.phone2 ?? '')).replace(/[^\d ]/g, '').includes(digits))));
  }, [leads, q, trash]);
  const shown = found.filter((l) => (!status || (status === 'latest' ? isLatest(l) : l.status === status)) && (!stage || (stage === 'none' ? !stageOf(l) : stageOf(l) === stage)));
  const owner = (l: Lead) => staff.find((s) => s.id === l.assigned_to)?.name ?? l.old_assignee ?? 'Unassigned';
  const reason = (l: Lead) => reasons.find((r) => r.id === l.lost_reason_id)?.name;
  const open = leads?.find((l) => l.id === openId);
  const stages = status && status !== 'latest' ? stagesFor(status as LeadStatus) : Object.entries(STAGES).map(([id, s]) => ({ id, label: s.label }));

  const pill = (id: string, label: string, n: number) => (
    <button key={id} type="button" aria-pressed={status === id} onClick={() => { setStatus(id); setStage(''); setLimit(PAGE); }}
      className={cn('min-h-11 shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-medium md:min-h-0 md:px-3', status === id ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card text-muted-foreground')}>{label} {n}</button>
  );

  return (
    <div className="mx-auto flex h-full w-full max-w-7xl flex-col gap-3">
      <div className="flex shrink-0 flex-wrap items-center gap-2">
        <h1 className="mr-auto text-2xl font-bold tracking-tight">{trash ? 'Trash' : 'Leads'}</h1>
        {trash && <Button className="max-md:h-11" variant="outline" size="lg" onClick={() => setLeftTrash(true)}>Back to leads</Button>}
        {canAddLead(accountRole) && <Button className="max-md:h-11" size="lg" onClick={() => setAdding(true)}><Plus /> New lead</Button>}
      </div>
      <div className="flex shrink-0 gap-2">
        <Input className="h-11 min-w-0 flex-1 md:h-9" value={q} onChange={(e) => { setQ(e.target.value); setLimit(PAGE); }} placeholder="Search name, phone, course or university" aria-label="Search leads" />
        {stages.length > 0 && (
          <Pick aria-label="Stage" className="w-32 sm:w-48" value={stage} onChange={(e) => { setStage(e.target.value); setLimit(PAGE); }}>
            <option value="">All stages</option><option value="none">Stage not set</option>
            {stages.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
          </Pick>
        )}
      </div>
      {leads && (
        <div className="flex shrink-0 gap-2 overflow-x-auto pb-1">
          {!trash && pill('latest', 'Latest', found.filter((l) => isLatest(l)).length)}
          {pill('', 'All', found.length)}
          {STATUSES.map((s) => pill(s.id, s.label, found.filter((l) => l.status === s.id).length))}
        </div>
      )}
      {failed && !leads && <p className="text-sm text-destructive">Could not load leads. <button className="underline" onClick={() => void reload()}>Try again</button></p>}
      {!leads && !failed && <p className="text-sm text-muted-foreground">Loading leads</p>}
      {leads && (
        <div data-scroll className="min-h-40 flex-1 overflow-y-auto overscroll-contain">
          <div className="grid gap-2 xl:grid-cols-2">{shown.slice(0, limit).map((l) => <LeadCard key={l.id} added lead={l} owner={owner(l)} reason={reason(l)} onOpen={() => setOpenId(l.id)} />)}</div>
          {!shown.length && <p className="py-10 text-center text-sm text-muted-foreground">No leads here.</p>}
          {shown.length > limit && <Button className="mt-3 max-md:h-11" variant="outline" size="lg" onClick={() => setLimit(limit + PAGE)}>Show more ({shown.length - limit})</Button>}
        </div>
      )}
      <NewLeadDialog open={adding} onClose={() => setAdding(false)} onSaved={reload} sources={sources} staff={staff} isAdmin={isAdmin} />
      {open && <LeadDialog key={open.id} lead={open} leads={leads!} onClose={() => setOpenId(null)} onSaved={reload} sources={sources} reasons={reasons} staff={staff} isAdmin={isAdmin} />}
    </div>
  );
}

export default function LeadsPage() {
  return <Suspense fallback={null}><Leads /></Suspense>;
}
