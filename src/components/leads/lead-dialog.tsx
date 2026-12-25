'use client';

import { useEffect, useState } from 'react';
import { MessageCircle, Phone } from 'lucide-react';
import { toast } from 'sonner';
import { Button, buttonVariants } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import type { Named } from '@/hooks/use-leads';
import { createClient } from '@/lib/supabase/client';
import { STAGES, STATUSES, cleanPhone, dialNumber, followupForStage, formatDate, stagesFor, statusOf, toLocalInput, type Lead, type LeadStatus } from '@/lib/leads/leads';
import { Field, Pick } from './fields';
import { HoldButton } from './hold-button';

interface Activity { id: string; action: string; details: { from?: string; to?: string }; created_at: string }
const EDITABLE = ['name', 'phone', 'phone2', 'email', 'course', 'university', 'location', 'source_id', 'status', 'stage', 'lost_reason_id', 'assigned_to', 'next_followup', 'note', 'wants_loan'] as const;

function describe(a: Activity): string {
  const to = a.details?.to;
  if (a.action === 'status_changed' && to) return `Status: ${statusOf(to as LeadStatus)?.label ?? to}`;
  if (a.action === 'stage_changed' && to) return `Stage: ${STAGES[to]?.label ?? to}`;
  if (a.action === 'followup_set' && to) return `Follow-up set for ${formatDate(to, true)}`;
  const s = a.action.replace(/_/g, ' ');
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Mount with key={lead.id} so each lead starts from its own values. */
export function LeadDialog({ lead, onClose, onSaved, sources, reasons, staff, isAdmin }: {
  lead: Lead; onClose: () => void; onSaved: () => void; sources: Named[]; reasons: Named[]; staff: Named[]; isAdmin: boolean;
}) {
  const [base] = useState(lead);
  const [d, setD] = useState(lead);
  const [error, setError] = useState('');
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [log, setLog] = useState<Activity[]>([]);
  useEffect(() => {
    void createClient().from('lead_activity').select('id,action,details,created_at').eq('lead_id', lead.id)
      .order('created_at', { ascending: false }).limit(15).then((r) => setLog((r.data ?? []) as Activity[]));
  }, [lead.id]);

  const changed = EDITABLE.filter((k) => (d[k] ?? '') !== (base[k] ?? ''));
  const set = (patch: Partial<Lead>) => { setError(''); setD((p) => ({ ...p, ...patch })); };
  const close = () => (changed.length ? setAsking(true) : onClose());

  const write = async (patch: Partial<Lead>, message: string) => {
    setBusy(true);
    const { data, error: err } = await createClient().from('leads').update(patch).eq('id', lead.id).select('id');
    setBusy(false);
    if (err || !data?.length) {
      setAsking(false);
      setError(!err ? 'Not saved. This lead is no longer available to you.' : err.code === '23505' ? 'Another lead already has this phone number.' : err.message);
      return;
    }
    toast.success(message);
    onSaved();
    onClose();
  };
  const save = () => {
    setAsking(false);
    if (changed.includes('phone') && !cleanPhone(d.phone)) return setError('Enter a valid 10-digit mobile number.');
    const patch = Object.fromEntries(changed.map((k) => [k, d[k] === '' ? null : d[k]])) as Partial<Lead>;
    if (patch.phone) patch.phone = cleanPhone(patch.phone)!;
    // A lead marked Not Interested saves without any other detail.
    if (d.status !== 'not_interested' && (!d.course?.trim() || !d.university?.trim()) && changed.some((k) => k === 'course' || k === 'university'))
      return setError('Course and university are required.');
    void write(patch, 'Lead saved');
  };
  const text = (k: 'name' | 'phone' | 'phone2' | 'email' | 'course' | 'university' | 'location', label: string, extra?: object) => (
    <Field label={label}><Input value={d[k] ?? ''} onChange={(e) => set({ [k]: e.target.value })} {...extra} /></Field>
  );
  const link = buttonVariants({ variant: 'outline', size: 'lg' });

  return (
    <Dialog open onOpenChange={(o) => { if (!o) close(); }}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-xl [&_input]:text-foreground [&_textarea]:text-foreground">
        <DialogHeader><DialogTitle>Lead details</DialogTitle></DialogHeader>
        {asking && (
          <div role="alertdialog" aria-label="Unsaved changes" className="sticky top-0 z-10 flex flex-wrap items-center gap-2 rounded-lg border border-border bg-muted p-3">
            <span className="flex-1 text-sm font-medium">You have unsaved changes.</span>
            <Button size="sm" onClick={save}>Save</Button>
            <Button size="sm" variant="destructive" onClick={onClose}>Discard</Button>
            <Button size="sm" variant="outline" onClick={() => setAsking(false)}>Stay</Button>
          </div>
        )}
        {error && <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}
        <Field label="Notes"><Textarea rows={3} value={d.note ?? ''} onChange={(e) => set({ note: e.target.value })} /></Field>
        {text('name', 'Name')}
        <div className="flex gap-2">
          <a className={link} href={`tel:+${dialNumber(base.phone)}`}><Phone /> Call</a>
          <a className={link} href={`https://wa.me/${dialNumber(base.phone)}`} target="_blank" rel="noreferrer"><MessageCircle /> WhatsApp</a>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Status">
            <Pick value={d.status} onChange={(e) => set({ status: e.target.value as LeadStatus, stage: null, lost_reason_id: null })}>
              {STATUSES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
            </Pick>
          </Field>
          {stagesFor(d.status).length > 0 && (
            <Field label="Stage">
              <Pick value={d.stage ?? ''} onChange={(e) => {
                const next = followupForStage(e.target.value);
                set({ stage: e.target.value || null, ...(next ? { next_followup: next } : {}) });
              }}>
                <option value="">Set stage</option>
                {stagesFor(d.status).map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
              </Pick>
            </Field>
          )}
          {d.status === 'not_interested' && (
            <Field label="Reason">
              <Pick value={d.lost_reason_id ?? ''} onChange={(e) => set({ lost_reason_id: e.target.value || null })}>
                <option value="">Select reason</option>
                {reasons.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
              </Pick>
            </Field>
          )}
          <Field label="Next follow-up">
            <Input type="datetime-local" value={toLocalInput(d.next_followup)} onChange={(e) => set({ next_followup: e.target.value ? new Date(e.target.value).toISOString() : null })} />
          </Field>
          {text('phone', isAdmin ? 'Phone' : 'Phone (admin can change)', { type: 'tel', readOnly: !isAdmin })}
          {text('phone2', 'Second phone', { type: 'tel' })}
          {text('course', 'Course')}
          {text('university', 'University')}
          {text('location', 'Location')}
          {text('email', 'Email', { type: 'email', placeholder: 'Optional' })}
          {isAdmin && (
            <Field label="Source">
              <Pick value={d.source_id ?? ''} onChange={(e) => set({ source_id: e.target.value || null })}>
                <option value="">Select source</option>{sources.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </Pick>
            </Field>
          )}
          {isAdmin && (
            <Field label="Assign to">
              <Pick value={d.assigned_to ?? ''} onChange={(e) => set({ assigned_to: e.target.value || null })}>
                <option value="">{lead.old_assignee ? `Unassigned (old CRM: ${lead.old_assignee})` : 'Unassigned'}</option>
                {staff.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </Pick>
            </Field>
          )}
        </div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="size-4 accent-primary" checked={d.wants_loan} onChange={(e) => set({ wants_loan: e.target.checked })} /> Wants an education loan</label>
        <Button size="lg" disabled={busy || !changed.length} onClick={save}>{busy ? 'Saving…' : 'Save details'}</Button>
        <p className="text-xs text-muted-foreground">
          Enquiry {formatDate(lead.created_at)}{lead.assigned_at ? ` · Assigned ${formatDate(lead.assigned_at)}` : ''}{lead.last_followup_at ? ` · Last follow-up ${formatDate(lead.last_followup_at)}` : ''}
        </p>
        {log.length > 0 && (
          <div><h3 className="mb-1.5 text-sm font-semibold">History</h3>
            <ul className="space-y-1 text-xs text-muted-foreground">{log.map((a) => <li key={a.id}><span className="text-foreground">{describe(a)}</span> · {formatDate(a.created_at, true)}</li>)}</ul>
          </div>
        )}
        {isAdmin && (
          <div className="flex flex-wrap gap-2 border-t border-border pt-4">
            {lead.deleted_at ? (
              <Button variant="outline" size="lg" disabled={busy} onClick={() => write({ deleted_at: null }, 'Lead restored')}>Restore from Trash</Button>
            ) : <>
              {lead.disabled
                ? <Button variant="outline" size="lg" disabled={busy} onClick={() => write({ disabled: false }, 'Lead enabled')}>Enable lead</Button>
                : <HoldButton onHold={() => void write({ disabled: true }, 'Lead disabled')}>Disable lead</HoldButton>}
              <HoldButton onHold={() => void write({ deleted_at: new Date().toISOString() }, 'Moved to Trash')}>Move to Trash</HoldButton>
            </>}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
