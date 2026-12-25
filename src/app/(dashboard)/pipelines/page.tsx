'use client';

import { useEffect, useMemo, useState } from 'react';
import { DndContext, DragOverlay, PointerSensor, TouchSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { toast } from 'sonner';
import { Pick } from '@/components/leads/fields';
import { LeadDialog } from '@/components/leads/lead-dialog';
import { DealsBoard } from '@/components/pipelines/deals-board';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/hooks/use-auth';
import { useLeads } from '@/hooks/use-leads';
import { createClient } from '@/lib/supabase/client';
import { STAGES, STATUSES, boardColumns, moveTo, stageOf, statusOf, type BoardColumn, type Lead } from '@/lib/leads/leads';
import { cn } from '@/lib/utils';

const PAGE = 30;
type Move = (lead: Lead, column: string) => void;
const columnOf = (l: Lead) => (l.status === 'not_interested' ? 'not_interested' : stageOf(l) ?? 'none');

function Card({ lead, owner, onOpen, onMove }: { lead: Lead; owner?: string; onOpen?: () => void; onMove?: Move }) {
  const s = statusOf(lead.status);
  return (
    <div className="rounded-xl border border-border bg-card p-3 shadow-xs">
      <button type="button" onClick={onOpen} className="block w-full min-w-0 text-left">
        <span title={lead.name ?? undefined} className="block truncate text-sm font-semibold text-foreground">{lead.name || 'No name'}</span>
        <span className="block truncate text-xs text-muted-foreground">{lead.phone}</span>
        <span title={lead.course ?? undefined} className="block truncate text-xs text-muted-foreground">{lead.course || 'Course not set'}</span>
        <span className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-2 py-0.5 text-foreground"><i className={cn('size-1.5 rounded-full', s.dot)} />{s.label}</span>
          {owner && <span className="max-w-full truncate text-muted-foreground" title={owner}>{owner}</span>}
        </span>
        {lead.status === 'admission_done' && <span className="mt-1 block truncate text-xs text-foreground">Admission by {lead.admission_by_name ?? 'not recorded'}</span>}
      </button>
      {onMove && (
        <Pick aria-label={`Move ${lead.name || lead.phone} to stage`} className="mt-2 md:h-8 md:text-xs" value={columnOf(lead)} onChange={(e) => onMove(lead, e.target.value)}>
          <option value="none" disabled={!moveTo('none', lead)}>No stage yet</option>
          {Object.entries(STAGES).map(([id, st]) => <option key={id} value={id}>{st.label}</option>)}
          <option value="not_interested">Not Interested</option>
        </Pick>
      )}
    </div>
  );
}
function Draggable({ id, children }: { id: string; children: React.ReactNode }) {
  const { setNodeRef, listeners, isDragging } = useDraggable({ id });
  return <div ref={setNodeRef} {...listeners} className={cn(isDragging && 'opacity-40')}>{children}</div>;
}
function Column({ column, limit, onMore, children }: { column: BoardColumn; limit: number; onMore: () => void; children: React.ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id: column.id });
  return (
    <section ref={setNodeRef} aria-label={column.label} className={cn('flex h-full w-72 shrink-0 flex-col rounded-xl border border-border bg-muted/40', isOver && 'border-primary bg-primary/5')}>
      <h2 className="flex shrink-0 items-center px-3 py-2.5 text-sm font-semibold">{column.label}<span className="ml-auto text-xs text-muted-foreground tabular-nums">{column.leads.length}</span></h2>
      <div className="min-h-0 flex-1 space-y-2 overflow-y-auto overscroll-y-contain px-2 pb-2">
        {children}
        {column.leads.length > limit && <Button variant="ghost" className="w-full max-md:h-11" onClick={onMore}>Show more ({column.leads.length - limit})</Button>}
      </div>
    </section>
  );
}

function LeadBoard() {
  const { leads, failed, reload, sources, reasons, staff, isAdmin } = useLeads();
  const [status, setStatus] = useState('');
  const [q, setQ] = useState('');
  const [limits, setLimits] = useState<Record<string, number>>({});
  const [openId, setOpenId] = useState<string | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [moved, setMoved] = useState<Record<string, Partial<Lead>>>({});
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 8 } }), useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 8 } }));
  const live = useMemo(() => (leads ?? []).filter((l) => !l.deleted_at).map((l) => ({ ...l, ...moved[l.id] })), [leads, moved]);
  const t = q.trim().toLowerCase();
  const columns = boardColumns(live.filter((l) => (!status || l.status === status) && (!t || [l.name, l.phone, l.course, l.university].some((x) => x?.toLowerCase().includes(t)))));
  const owner = (l: Lead) => (isAdmin ? staff.find((s) => s.id === l.assigned_to)?.name ?? l.old_assignee ?? 'Unassigned' : undefined);

  const move: Move = async (lead, column) => {
    if (columnOf(lead) === column) return;
    const patch = moveTo(column, lead);
    if (!patch) return void toast.error('Choose a stage for this lead.');
    setMoved((m) => ({ ...m, [lead.id]: patch }));
    const { data, error } = await createClient().from('leads').update(patch).eq('id', lead.id).select('id');
    if (error || !data?.length) toast.error(error?.hint === 'FOLLOWUP_LIMIT' ? error.message : 'Could not move the lead. Please try again.');
    else toast.success(`${lead.name || lead.phone} moved to ${column === 'none' ? 'No stage yet' : column === 'not_interested' ? 'Not Interested' : STAGES[column].label}`);
    await reload();
    setMoved((m) => { const n = { ...m }; delete n[lead.id]; return n; });
  };
  const drop = (e: DragEndEvent) => {
    setDragId(null);
    const lead = live.find((l) => l.id === e.active.id);
    if (lead && e.over) void move(lead, String(e.over.id));
  };
  const open = leads?.find((l) => l.id === openId);
  const dragged = live.find((l) => l.id === dragId);

  return (
    <>
      <div className="flex shrink-0 flex-wrap gap-2">
        <Input className="h-11 min-w-40 flex-1 md:h-9" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, phone, course or university" aria-label="Search pipeline" />
        <Pick aria-label="Status" className="w-44" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">All statuses</option>{STATUSES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
        </Pick>
      </div>
      {failed && !leads && <p className="text-sm text-destructive">Could not load leads. <button className="underline" onClick={() => void reload()}>Try again</button></p>}
      {!leads && !failed && <p className="text-sm text-muted-foreground">Loading leads</p>}
      {leads && (
        <DndContext id="lead-pipeline" sensors={sensors} onDragStart={(e) => setDragId(String(e.active.id))} onDragCancel={() => setDragId(null)} onDragEnd={drop}>
          <div className="flex min-h-72 flex-1 gap-3 overflow-x-auto overscroll-x-contain pb-1">
            {columns.map((c) => {
              const limit = limits[c.id] ?? PAGE;
              return (
                <Column key={c.id} column={c} limit={limit} onMore={() => setLimits((m) => ({ ...m, [c.id]: limit + PAGE }))}>
                  {c.leads.slice(0, limit).map((l) => <Draggable key={l.id} id={l.id}><Card lead={l} owner={owner(l)} onOpen={() => setOpenId(l.id)} onMove={move} /></Draggable>)}
                </Column>
              );
            })}
          </div>
          <DragOverlay>{dragged && <Card lead={dragged} owner={owner(dragged)} />}</DragOverlay>
        </DndContext>
      )}
      {open && <LeadDialog key={open.id} lead={open} leads={leads!} onClose={() => setOpenId(null)} onSaved={reload} sources={sources} reasons={reasons} staff={staff} isAdmin={isAdmin} />}
    </>
  );
}

export default function PipelinesPage() {
  const { canManageMembers: isAdmin } = useAuth();
  const [deals, setDeals] = useState(0);
  const [view, setView] = useState<'leads' | 'deals'>('leads');
  // The money pipeline stays out of the way until it holds a deal.
  useEffect(() => {
    if (!isAdmin) return;
    void createClient().from('deals').select('id', { count: 'exact', head: true }).then((r) => setDeals(r.count ?? 0));
  }, [isAdmin]);
  return (
    <div className={cn('flex flex-col gap-3', view === 'leads' && 'h-full')}>
      <div className="flex shrink-0 flex-wrap items-center gap-2">
        <h1 className="mr-auto text-2xl font-bold tracking-tight">Student pipeline</h1>
        {isAdmin && deals > 0 && <Button variant="outline" size="lg" onClick={() => setView(view === 'leads' ? 'deals' : 'leads')}>{view === 'leads' ? `Deals (${deals})` : 'Student pipeline'}</Button>}
      </div>
      {view === 'leads' ? <LeadBoard /> : <DealsBoard />}
    </div>
  );
}
