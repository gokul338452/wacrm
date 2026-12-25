'use client';

import { Suspense, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { DndContext, PointerSensor, TouchSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { Columns3, List, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { Field, Pick } from '@/components/leads/fields';
import { LeadCard } from '@/components/leads/lead-card';
import { LeadDialog } from '@/components/leads/lead-dialog';
import { NewLeadDialog } from '@/components/leads/new-lead-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useLeads } from '@/hooks/use-leads';
import { createClient } from '@/lib/supabase/client';
import { STATUSES, stagesFor, type Lead, type LeadStatus } from '@/lib/leads/leads';
import { cn } from '@/lib/utils';

const PAGE = 50;

function Column({ id, children }: { id: string; children: React.ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id });
  return <div ref={setNodeRef} className={cn('flex w-72 shrink-0 flex-col gap-2 rounded-xl border border-border bg-muted/40 p-2', isOver && 'border-primary bg-primary/5')}>{children}</div>;
}
function Draggable({ id, children }: { id: string; children: React.ReactNode }) {
  const { setNodeRef, listeners, transform, isDragging } = useDraggable({ id });
  return <div ref={setNodeRef} {...listeners} className={cn(isDragging && 'relative z-20 opacity-80')} style={transform ? { transform: `translate(${transform.x}px, ${transform.y}px)` } : undefined}>{children}</div>;
}

function Leads() {
  const params = useSearchParams();
  const { leads, failed, reload, sources, reasons, staff, isAdmin } = useLeads();
  const [view, setView] = useState<'list' | 'pipeline'>('list');
  const [status, setStatus] = useState(params.get('status') ?? '');
  const [stage, setStage] = useState('');
  const [q, setQ] = useState('');
  const [trash, setTrash] = useState(false);
  const [limit, setLimit] = useState(PAGE);
  const [openId, setOpenId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [moved, setMoved] = useState<Record<string, LeadStatus>>({});
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 8 } }), useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 8 } }));

  const found = useMemo(() => {
    const t = q.trim().toLowerCase();
    const digits = t.replace(/\D/g, '');
    return (leads ?? []).map((l) => (moved[l.id] ? { ...l, status: moved[l.id] } : l)).filter((l) =>
      !!l.deleted_at === trash && (!t || [l.name, l.course, l.university, l.location, l.email].some((x) => x?.toLowerCase().includes(t)) || (digits.length > 2 && (l.phone + ' ' + (l.phone2 ?? '')).replace(/[^\d ]/g, '').includes(digits))));
  }, [leads, moved, q, trash]);
  const shown = found.filter((l) => (!status || l.status === status) && (!stage || (stage === 'none' ? !l.stage : l.stage === stage)));
  const owner = (l: Lead) => (isAdmin ? staff.find((s) => s.id === l.assigned_to)?.name ?? l.old_assignee ?? 'Unassigned' : undefined);
  const reason = (l: Lead) => reasons.find((r) => r.id === l.lost_reason_id)?.name;
  const open = leads?.find((l) => l.id === openId);

  const drop = async (e: DragEndEvent) => {
    const id = String(e.active.id);
    const to = e.over?.id as LeadStatus | undefined;
    const lead = found.find((l) => l.id === id);
    if (!to || !lead || lead.status === to) return;
    setMoved((m) => ({ ...m, [id]: to }));
    const { data, error } = await createClient().from('leads').update({ status: to }).eq('id', id).select('id');
    if (error || !data?.length) toast.error('Could not move the lead. Please try again.');
    else toast.success(`Moved to ${STATUSES.find((s) => s.id === to)!.label}`);
    await reload();
    setMoved((m) => { const n = { ...m }; delete n[id]; return n; });
  };
  const pill = (id: string, label: string, n: number) => (
    <button key={id} type="button" aria-pressed={status === id} onClick={() => { setStatus(id); setStage(''); setLimit(PAGE); }}
      className={cn('shrink-0 rounded-full border px-3 py-1.5 text-xs font-medium', status === id ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card text-muted-foreground')}>{label} {n}</button>
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="mr-auto text-2xl font-bold tracking-tight">{trash ? 'Trash' : isAdmin ? 'Leads' : 'My leads'}</h1>
        {isAdmin && <Button variant="outline" size="lg" onClick={() => setTrash(!trash)}>{trash ? 'Back to leads' : 'Trash'}</Button>}
        <Button variant="outline" size="lg" onClick={() => setView(view === 'list' ? 'pipeline' : 'list')}>{view === 'list' ? <><Columns3 /> Pipeline</> : <><List /> List</>}</Button>
        <Button size="lg" onClick={() => setAdding(true)}><Plus /> New lead</Button>
      </div>
      <Input className="h-10" value={q} onChange={(e) => { setQ(e.target.value); setLimit(PAGE); }} placeholder="Search name, phone, course or university" aria-label="Search leads" />
      {failed && !leads && <p className="text-sm text-destructive">Could not load leads. <button className="underline" onClick={() => void reload()}>Try again</button></p>}
      {!leads && !failed && <p className="text-sm text-muted-foreground">Loading leads…</p>}
      {leads && view === 'list' && <>
        <div className="flex gap-2 overflow-x-auto pb-1">
          {pill('', 'All', found.length)}
          {STATUSES.map((s) => pill(s.id, s.label, found.filter((l) => l.status === s.id).length))}
        </div>
        {status && stagesFor(status as LeadStatus).length > 0 && (
          <div className="max-w-60"><Field label="Stage"><Pick value={stage} onChange={(e) => setStage(e.target.value)}>
            <option value="">All stages</option><option value="none">Stage not set</option>
            {stagesFor(status as LeadStatus).map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
          </Pick></Field></div>
        )}
        <div className="grid gap-2 xl:grid-cols-2">{shown.slice(0, limit).map((l) => <LeadCard key={l.id} lead={l} owner={owner(l)} reason={reason(l)} onOpen={() => setOpenId(l.id)} />)}</div>
        {!shown.length && <p className="py-10 text-center text-sm text-muted-foreground">No leads here.</p>}
        {shown.length > limit && <Button variant="outline" size="lg" onClick={() => setLimit(limit + PAGE)}>Show more ({shown.length - limit})</Button>}
      </>}
      {leads && view === 'pipeline' && (
        <DndContext id="lead-pipeline" sensors={sensors} onDragEnd={drop}>
          <div className="flex items-start gap-3 overflow-x-auto pb-4">
            {STATUSES.map((s) => {
              const list = found.filter((l) => l.status === s.id);
              return (
                <Column key={s.id} id={s.id}>
                  <h2 className="flex items-center gap-2 px-1 py-1 text-sm font-semibold"><i className={cn('size-2 rounded-full', s.dot)} />{s.label}<span className="ml-auto text-xs text-muted-foreground">{list.length}</span></h2>
                  {list.slice(0, limit).map((l) => <Draggable key={l.id} id={l.id}><LeadCard compact lead={l} owner={owner(l)} reason={reason(l)} onOpen={() => setOpenId(l.id)} /></Draggable>)}
                  {list.length > limit && <Button variant="ghost" onClick={() => setLimit(limit + PAGE)}>Show more</Button>}
                </Column>
              );
            })}
          </div>
        </DndContext>
      )}
      <NewLeadDialog open={adding} onClose={() => setAdding(false)} onSaved={reload} sources={sources} staff={staff} isAdmin={isAdmin} />
      {open && <LeadDialog key={open.id} lead={open} onClose={() => setOpenId(null)} onSaved={reload} sources={sources} reasons={reasons} staff={staff} isAdmin={isAdmin} />}
    </div>
  );
}

export default function LeadsPage() {
  return <Suspense fallback={null}><Leads /></Suspense>;
}
