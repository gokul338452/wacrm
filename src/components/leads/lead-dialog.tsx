'use client';

import { useState } from 'react';
import { MessageCircle, Phone } from 'lucide-react';
import { toast } from 'sonner';
import { Button, buttonVariants } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useAuth } from '@/hooks/use-auth';
import { callLeads, logContact, type Named } from '@/hooks/use-leads';
import { createClient } from '@/lib/supabase/client';
import { DAILY_LIMIT, STATUSES, cleanPhone, dayCounts, dialNumber, followupForStage, formatDate, isOpen, stageOf, stagesFor, type Lead, type LeadStatus } from '@/lib/leads/leads';
import { canDeleteLeadForever, canRestoreLead, canTrashLead } from '@/lib/leads/permissions';
import { istDay } from '@/lib/ist';
import { Field, Pick } from './fields';
import { FollowUpPicker } from './follow-up-picker';
import { HoldButton } from './hold-button';
import { LeadLinks } from './lead-links';
import { LeadTimeline } from './lead-timeline';

const EDITABLE = ['name', 'phone', 'phone2', 'email', 'course', 'university', 'location', 'source_id', 'status', 'stage', 'lost_reason_id', 'assigned_to', 'next_followup', 'note', 'wants_loan', 'admission_by'] as const;

/** Mount with key={lead.id} so each lead starts from its own values. */
export function LeadDialog({ lead, leads, onClose, onSaved, sources, reasons, staff, isAdmin }: {
  lead: Lead; leads: Lead[]; onClose: () => void; onSaved: () => void; sources: Named[]; reasons: Named[]; staff: Named[]; isAdmin: boolean;
}) {
  const { accountRole, user } = useAuth();
  const [base] = useState(lead);
  const [d, setD] = useState(lead);
  const [error, setError] = useState('');
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [overLimit, setOverLimit] = useState(false);
  const [contacts, setContacts] = useState(0);

  const changed = EDITABLE.filter((k) => (d[k] ?? '') !== (base[k] ?? ''));
  const set = (patch: Partial<Lead>) => { setError(''); setD((p) => ({ ...p, ...patch })); };
  const counts = dayCounts(leads, d.assigned_to, lead.id);
  // The same test as the database: a new day, a new owner, or a closed lead opened again.
  const day = d.next_followup ? istDay(d.next_followup) : '';
  const needsSlot = !!day && day >= istDay() && isOpen(d) && !lead.disabled && !lead.deleted_at
    && (day !== (base.next_followup ? istDay(base.next_followup) : '') || (d.assigned_to || null) !== (base.assigned_to || null) || !isOpen(base));
  const full = needsSlot && (counts[day] ?? 0) >= DAILY_LIMIT;
  const contacted = (kind: 'call' | 'whatsapp') => { logContact(lead.id, kind); window.setTimeout(() => setContacts((n) => n + 1), 1500); };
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
  // Trash, restore and permanent delete go through the server, which checks who is asking.
  const act = async (method: 'PATCH' | 'DELETE', message: string, action?: 'trash' | 'restore') => {
    setBusy(true);
    const problem = await callLeads(`/${lead.id}`, method, action && { action });
    setBusy(false);
    if (problem) return setError(problem);
    toast.success(message);
    onSaved();
    onClose();
  };
  const mayTrash = canTrashLead(accountRole, user?.id, lead);
  const mayRestore = !!lead.deleted_at && canRestoreLead(accountRole);
  const mayDelete = !!lead.deleted_at && canDeleteLeadForever(accountRole);
  const save = () => {
    setAsking(false);
    if (changed.includes('phone') && !cleanPhone(d.phone)) return setError('Enter a valid 10-digit mobile number.');
    const patch = Object.fromEntries(changed.map((k) => [k, d[k] === '' ? null : d[k]])) as Partial<Lead>;
    if (patch.phone) patch.phone = cleanPhone(patch.phone)!;
    // A lead marked Not Interested saves without any other detail.
    if (d.status !== 'not_interested' && (!d.course?.trim() || !d.university?.trim()) && changed.some((k) => k === 'course' || k === 'university'))
      return setError('Course and university are required.');
    if (full && !overLimit) return setError('That day already has 5 follow-ups. Choose another day' + (isAdmin ? ', or press Schedule anyway.' : '.'));
    if (full) patch.followup_override = true;
    void write(patch, 'Lead saved');
  };
  const text = (k: 'name' | 'phone' | 'phone2' | 'email' | 'course' | 'university' | 'location', label: string, extra?: object) => (
    <Field label={label}><Input title={d[k] ?? undefined} value={d[k] ?? ''} onChange={(e) => set({ [k]: e.target.value })} {...extra} /></Field>
  );
  const link = buttonVariants({ variant: 'outline', size: 'lg', className: 'max-md:h-11 max-md:flex-1' });

  return (
    <Dialog open onOpenChange={(o) => { if (!o) close(); }}>
      <DialogContent className="flex max-h-[92dvh] flex-col gap-0 overflow-hidden p-0 sm:max-w-xl max-md:[&_[data-slot=button]]:min-h-11 max-md:[&_[data-slot=input]]:h-11 [&_input]:text-foreground [&_textarea]:text-foreground">
        <DialogHeader className="shrink-0 border-b border-border p-4"><DialogTitle>Lead details</DialogTitle></DialogHeader>
        {asking && (
          <div role="alertdialog" aria-label="Unsaved changes" className="flex shrink-0 flex-wrap items-center gap-2 border-b border-border bg-muted p-3">
            <span className="flex-1 text-sm font-medium">You have unsaved changes.</span>
            <Button size="sm" onClick={save}>Save</Button>
            <Button size="sm" variant="destructive" onClick={onClose}>Discard</Button>
            <Button size="sm" variant="outline" onClick={() => setAsking(false)}>Stay</Button>
          </div>
        )}
        {error && <p role="alert" className="shrink-0 bg-destructive/10 px-4 py-2 text-sm text-destructive">{error}</p>}
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain p-4">
        <Field label="Notes"><Textarea rows={3} value={d.note ?? ''} onChange={(e) => set({ note: e.target.value })} /></Field>
        {text('name', 'Name')}
        <div className="flex gap-2">
          <a className={link} href={`tel:+${dialNumber(base.phone)}`} onClick={() => contacted('call')}><Phone /> Call</a>
          <a className={link} href={`https://wa.me/${dialNumber(base.phone)}`} target="_blank" rel="noreferrer" onClick={() => contacted('whatsapp')}><MessageCircle /> WhatsApp</a>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Status">
            <Pick value={d.status} onChange={(e) => { const status = e.target.value as LeadStatus; set({ status, stage: status === 'admission_done' ? 'converted' : null, lost_reason_id: null }); }}>
              {STATUSES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
            </Pick>
          </Field>
          {stagesFor(d.status).length > 0 && (
            <Field label="Stage">
              <Pick value={stageOf(d) ?? ''} onChange={(e) => {
                if (e.target.value === 'converted') return set({ status: 'admission_done', stage: 'converted', lost_reason_id: null });
                const next = followupForStage(e.target.value, new Date(), counts);
                set({ stage: e.target.value || null, ...(next ? { next_followup: next } : {}) });
              }}>
                {d.status !== 'admission_done' && <option value="">Set stage</option>}
                {stagesFor(d.status).map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
                {d.status !== 'admission_done' && <option value="converted">Converted (admission done)</option>}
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
          {d.status === 'admission_done' && (
            <Field label="Admission taken by">
              <Pick value={d.admission_by ?? ''} onChange={(e) => set({ admission_by: e.target.value || null })}>
                <option value="">{base.status === 'admission_done' ? 'Not recorded' : 'You (set when saved)'}</option>
                {d.admission_by && !staff.some((s) => s.id === d.admission_by) && <option value={d.admission_by}>{d.admission_by_name ?? 'Former member'}</option>}
                {staff.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </Pick>
            </Field>
          )}
          {isOpen(d) && <FollowUpPicker value={d.next_followup} onChange={(next_followup) => { setOverLimit(false); set({ next_followup }); }}
            counts={counts} full={full} allowed={overLimit} onAllow={() => { setError(''); setOverLimit(true); }} isAdmin={isAdmin} />}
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
              <Pick value={d.assigned_to ?? ''} onChange={(e) => { setOverLimit(false); set({ assigned_to: e.target.value || null }); }}>
                <option value="">{lead.old_assignee ? `Unassigned (old CRM: ${lead.old_assignee})` : 'Unassigned'}</option>
                {staff.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </Pick>
            </Field>
          )}
        </div>
        <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" className="size-4 accent-primary" checked={d.wants_loan} onChange={(e) => set({ wants_loan: e.target.checked })} /> Wants an education loan</label>
        <dl className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
          {([['Enquiry', lead.created_at], ['Assigned', lead.assigned_at], ['Last follow-up', lead.last_followup_at], ['Admission', lead.admission_at]] as const).filter(([, at]) => at).map(([k, at]) => (
            <div key={k}><dt className="text-muted-foreground">{k}</dt><dd className="text-foreground">{formatDate(at)}</dd></div>
          ))}
        </dl>
        {!lead.disabled && !lead.deleted_at && <LeadLinks leadId={lead.id} onChange={() => setContacts((n) => n + 1)} />}
        <LeadTimeline lead={lead} version={contacts} />
        {(isAdmin || mayTrash) && (
          <div className="flex flex-wrap gap-2 border-t border-border pt-4">
            {mayRestore && <Button variant="outline" size="lg" disabled={busy} onClick={() => void act('PATCH', 'Lead restored', 'restore')}>Restore from Trash</Button>}
            {mayDelete && <HoldButton onHold={() => void act('DELETE', 'Lead deleted permanently')}>Delete permanently</HoldButton>}
            {isAdmin && !lead.deleted_at && (lead.disabled
              ? <Button variant="outline" size="lg" disabled={busy} onClick={() => write({ disabled: false }, 'Lead enabled')}>Enable lead</Button>
              : <HoldButton onHold={() => void write({ disabled: true }, 'Lead disabled')}>Disable lead</HoldButton>)}
            {mayTrash && <HoldButton onHold={() => void act('PATCH', 'Moved to Trash', 'trash')}>Move to Trash</HoldButton>}
            {mayDelete && <p className="w-full text-xs text-muted-foreground">Delete permanently removes this lead and its history. It cannot be undone.</p>}
          </div>
        )}
        </div>
        <div className="shrink-0 border-t border-border p-3"><Button size="lg" className="w-full" disabled={busy || !changed.length} onClick={save}>{busy ? 'Saving…' : 'Save details'}</Button></div>
      </DialogContent>
    </Dialog>
  );
}
