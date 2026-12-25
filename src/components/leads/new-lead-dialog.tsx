'use client';

import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { callLeads, type Named } from '@/hooks/use-leads';
import { cleanPhone } from '@/lib/leads/leads';
import { Field, Pick } from './fields';

export function NewLeadDialog({ open, onClose, onSaved, sources, staff, isAdmin }: {
  open: boolean; onClose: () => void; onSaved: () => void; sources: Named[]; staff: Named[]; isAdmin: boolean;
}) {
  const [error, setError] = useState('');
  const [noName, setNoName] = useState(false);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const v = (k: string) => String(f.get(k) ?? '').trim();
    const phone = cleanPhone(v('phone'));
    if (!v('phone')) return setError('Phone number is required. A lead cannot be saved without it.');
    if (!phone) return setError('Enter a valid 10-digit mobile number.');
    if (!v('course')) return setError('Course is required.');
    if (!v('university')) return setError('University is required.');
    if (!v('name') && !noName) {
      setNoName(true);
      return setError('No name entered. Press Save lead again to save without a name.');
    }
    setBusy(true);
    // The server sets who added it, and gives a staff member's lead to them.
    const problem = await callLeads('', 'POST', {
      name: v('name'), phone, email: v('email'), course: v('course'), university: v('university'), location: v('location'),
      source_id: v('source'), ...(isAdmin ? { assigned_to: v('assign') } : {}),
    });
    setBusy(false);
    if (problem) return setError(problem);
    toast.success('Lead saved');
    setError('');
    setNoName(false);
    onSaved();
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) { setError(''); setNoName(false); onClose(); } }}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto max-md:[&_[data-slot=button]]:min-h-11 max-md:[&_[data-slot=input]]:h-11 sm:max-w-md">
        <DialogHeader><DialogTitle>New lead</DialogTitle></DialogHeader>
        <form onSubmit={submit} noValidate className="grid gap-3">
          {error && <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}
          <Field label="Name"><Input name="name" autoComplete="off" /></Field>
          <Field label="Phone *"><Input name="phone" type="tel" inputMode="numeric" placeholder="10-digit mobile number" autoComplete="off" /></Field>
          <Field label="Course *"><Input name="course" autoComplete="off" /></Field>
          <Field label="University *"><Input name="university" autoComplete="off" /></Field>
          <Field label="Location"><Input name="location" autoComplete="off" /></Field>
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
