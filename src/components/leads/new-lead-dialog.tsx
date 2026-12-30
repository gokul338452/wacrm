'use client';

import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { callLeads, type Named } from '@/hooks/use-leads';
import { PHONE_HELP, cleanPhone } from '@/lib/leads/phone';
import { Field, Pick } from './fields';
import { PhoneInput } from './phone-input';

export function NewLeadDialog({ open, onClose, onSaved, sources, staff, isAdmin }: {
  open: boolean; onClose: () => void; onSaved: () => void; sources: Named[]; staff: Named[]; isAdmin: boolean;
}) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [typed, setTyped] = useState('');
  const reset = () => { setError(''); setTyped(''); };

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const v = (k: string) => String(f.get(k) ?? '').trim();
    const phone = cleanPhone(typed);
    // Only name and phone are needed to add a lead. Course and university usually come up on a later call.
    if (!v('name')) return setError('Name is required.');
    if (!typed.trim()) return setError('Phone number is required. A lead cannot be saved without it.');
    if (!phone) return setError(PHONE_HELP);
    setBusy(true);
    // The server sets who added it, and gives a staff member's lead to them.
    const problem = await callLeads('', 'POST', {
      name: v('name'), phone, email: v('email'), course: v('course'), university: v('university'), location: v('location'),
      source_id: v('source'), ...(isAdmin ? { assigned_to: v('assign') } : {}),
    });
    setBusy(false);
    if (problem) return setError(problem);
    toast.success('Lead saved');
    reset();
    onSaved();
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) { reset(); onClose(); } }}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto max-md:[&_[data-slot=button]]:min-h-11 max-md:[&_[data-slot=input]]:h-11 sm:max-w-md">
        <DialogHeader><DialogTitle>New lead</DialogTitle></DialogHeader>
        <form onSubmit={submit} noValidate className="grid gap-3">
          {error && <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}
          <Field label="Name *"><Input name="name" autoComplete="off" /></Field>
          <PhoneInput label="Phone *" value={typed} onChange={setTyped} />
          <Field label="Course"><Input name="course" placeholder="Optional" autoComplete="off" /></Field>
          <Field label="University"><Input name="university" placeholder="Optional" autoComplete="off" /></Field>
          <Field label="Location"><Input name="location" placeholder="Optional" autoComplete="off" /></Field>
          <Field label="Email"><Input name="email" type="email" placeholder="Optional" autoComplete="off" /></Field>
          <Field label="Source">
            <Pick name="source"><option value="">Select source</option>{sources.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Pick>
          </Field>
          {isAdmin ? (
            <Field label="Assign to">
              <Pick name="assign"><option value="">Unassigned</option>{staff.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Pick>
            </Field>
          ) : <p className="text-xs text-muted-foreground">This lead will be added to your leads.</p>}
          <Button type="submit" size="lg" disabled={busy}>{busy ? 'Saving…' : 'Save lead'}</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
