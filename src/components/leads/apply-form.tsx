'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { BusinessBrand } from '@/components/brand/quickenrol-logo';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { FORMS, type FormKind } from '@/lib/leads/forms';
import { createClient } from '@/lib/supabase/client';
import { Field, Pick } from './fields';

type State = 'loading' | 'open' | 'saved' | 'submitted' | 'expired' | 'invalid' | 'error';
const MESSAGES: Partial<Record<State, [string, string]>> = {
  saved: ['Thank you', 'Your details are with your QuickEnrol counsellor, who will call you and collect your documents.'],
  submitted: ['Already submitted', 'This form has been filled in. Ask your counsellor for a new link if something needs to change.'],
  expired: ['This link has expired', 'Links work for 14 days. Ask your QuickEnrol counsellor for a new one.'],
  invalid: ['This link does not work', 'It may have been replaced. Ask your QuickEnrol counsellor for a new one.'],
};

export function ApplyForm({ kind, token }: { kind: FormKind; token: string }) {
  const form = FORMS[kind];
  /** /apply/loan/preview shows the form with sample details and saves nothing. */
  const preview = token === 'preview';
  const [state, setState] = useState<State>(preview ? 'open' : 'loading');
  const [values, setValues] = useState<Record<string, string>>(preview ? { full_name: 'Sample Student', course: 'MBA', university: 'Sample University' } : {});
  const [agreed, setAgreed] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    if (preview) return;
    void createClient().rpc('open_lead_form', { p_kind: kind, p_token: token }).then(({ data, error: err }) => {
      if (err || !data) return setState('error');
      const d = data as { state: State; name?: string; course?: string; university?: string };
      setValues({ full_name: d.name ?? '', course: d.course ?? '', university: d.university ?? '' });
      setState(d.state);
    });
  }, [kind, token, preview]);
  useEffect(load, [load]);

  const set = (id: string, v: string) => { setError(''); setValues((p) => ({ ...p, [id]: v })); };
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!agreed) return setError('Please tick the box to confirm.');
    if (preview) return setState('saved');
    setBusy(true);
    const { data, error: err } = await createClient().rpc('submit_lead_form', { p_kind: kind, p_token: token, p_data: { ...values, agreed: 'yes' } });
    setBusy(false);
    if (err) return setError(err.code === 'P0001' ? err.message : 'Could not send the form. Check your internet and try again.');
    setState((data as { state: State }).state);
  };
  const message = MESSAGES[state];

  return (
    <main className="mx-auto min-h-dvh w-full max-w-xl px-4 py-6 sm:py-10">
      <div className="rounded-xl border border-border bg-card p-4 sm:p-6">
        <BusinessBrand />
        {preview && <p className="mb-4 rounded-lg bg-muted px-3 py-2 text-sm">Preview with sample details. Nothing is saved.</p>}
        {state === 'loading' && <p className="py-8 text-center text-sm text-muted-foreground">Opening your form</p>}
        {state === 'error' && <p className="py-8 text-center text-sm">Could not open the form. <button className="text-primary underline" onClick={load}>Try again</button></p>}
        {message && <div role="status" className="py-8 text-center"><h1 className="text-xl font-bold">{message[0]}</h1><p className="mt-2 text-sm text-muted-foreground">{message[1]}</p></div>}
        {state === 'open' && (
          <form onSubmit={submit} className="space-y-4 [&_input]:text-foreground">
            <div><h1 className="text-xl font-bold">{form.title}</h1><p className="mt-1 text-sm text-muted-foreground">{form.intro}</p></div>
            {form.fields.map((f) => {
              const v = values[f.id] ?? '';
              if (f.many) {
                const chosen = v ? v.split(', ') : [];
                return (
                  <fieldset key={f.id} className="space-y-2">
                    <legend className="mb-1.5 text-xs font-medium text-muted-foreground">{f.label}</legend>
                    {f.many.map((o) => (
                      <label key={o} className="flex items-center gap-2 text-sm"><input type="checkbox" className="size-4 accent-primary" checked={chosen.includes(o)}
                        onChange={(e) => set(f.id, f.many!.filter((x) => (x === o ? e.target.checked : chosen.includes(x))).join(', '))} /> {o}</label>
                    ))}
                    <p className="text-xs text-muted-foreground">No upload needed. Your counsellor will collect the files.</p>
                  </fieldset>
                );
              }
              return (
                <Field key={f.id} label={f.required ? `${f.label} (required)` : f.label}>
                  {f.options ? <Pick value={v} onChange={(e) => set(f.id, e.target.value)}><option value="">Select</option>{f.options.map((o) => <option key={o}>{o}</option>)}</Pick>
                    : f.long ? <Textarea rows={3} maxLength={500} value={v} onChange={(e) => set(f.id, e.target.value)} />
                    : <Input value={v} required={f.required} maxLength={f.type === 'number' ? 8 : 120} type={f.type === 'tel' ? 'tel' : 'text'} inputMode={f.type === 'number' ? 'numeric' : undefined}
                        onChange={(e) => set(f.id, f.type === 'number' ? e.target.value.replace(/\D/g, '') : e.target.value)} />}
                </Field>
              );
            })}
            <p className="rounded-lg bg-muted px-3 py-2 text-xs">Never enter Aadhaar, PAN, bank or card details, passwords or OTPs here. QuickEnrol will not ask for them on this form.</p>
            <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-0.5 size-4 accent-primary" checked={agreed} onChange={(e) => { setError(''); setAgreed(e.target.checked); }} /> {form.agree}</label>
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            <Button type="submit" size="lg" className="w-full" disabled={busy}>{busy ? 'Sending' : 'Submit'}</Button>
          </form>
        )}
      </div>
    </main>
  );
}
