'use client';

import { useCallback, useEffect, useState } from 'react';
import { Copy, Link2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button, buttonVariants } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { FORM_LABEL, answersOf, type FormKind } from '@/lib/leads/forms';
import { formatDate } from '@/lib/ist';
import { createClient } from '@/lib/supabase/client';
import { copyText } from '@/lib/copy-text';

interface LeadLink { id: string; kind: FormKind; created_by_name: string | null; created_at: string; expires_at: string; revoked_at: string | null; submitted_at: string | null }
interface Submission { id: string; kind: FormKind; data: Record<string, string>; created_at: string }

/** Form links for the student. The full link is readable only right after it is made. */
export function LeadLinks({ leadId, onChange }: { leadId: string; onChange: () => void }) {
  const [links, setLinks] = useState<LeadLink[]>([]);
  const [forms, setForms] = useState<Submission[]>([]);
  const [fresh, setFresh] = useState<{ kind: FormKind; url: string; expires: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    const db = createClient();
    void db.from('lead_links').select('id,kind,created_by_name,created_at,expires_at,revoked_at,submitted_at').eq('lead_id', leadId).order('created_at', { ascending: false }).limit(20)
      .then(({ data, error: err }) => { if (err) setError('Could not load links.'); else setLinks((data ?? []) as LeadLink[]); });
    void db.from('lead_form_submissions').select('id,kind,data,created_at').eq('lead_id', leadId).order('created_at', { ascending: false }).limit(20)
      .then(({ data }) => setForms((data ?? []) as Submission[]));
  }, [leadId]);
  useEffect(load, [load]);

  const run = async (work: () => PromiseLike<{ error: { message: string } | null }>) => {
    setBusy(true); setError('');
    const { error: err } = await work();
    setBusy(false);
    if (err) return setError(err.message);
    load(); onChange();
  };
  const generate = (kind: FormKind) => run(async () => {
    const res = await createClient().rpc('create_lead_link', { p_lead: leadId, p_kind: kind });
    if (res.data) {
      const d = res.data as { token: string; expires_at: string };
      setFresh({ kind, url: `${window.location.origin}/apply/${kind}/${d.token}`, expires: d.expires_at });
    }
    return res;
  });
  const revoke = (id: string, kind: FormKind) => run(async () => {
    const res = await createClient().rpc('revoke_lead_link', { p_link: id });
    if (!res.error && fresh?.kind === kind) setFresh(null);
    return res;
  });
  // Set once per load, so reading the clock here keeps the list steady while it is open.
  const [now] = useState(() => Date.now());
  const open = links.filter((l) => !l.revoked_at && !l.submitted_at && new Date(l.expires_at).getTime() > now);

  return (
    <section aria-label="Student forms" className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="flex-1 text-sm font-semibold">Student forms</h3>
        <DropdownMenu>
          <DropdownMenuTrigger disabled={busy} className={buttonVariants({ variant: 'outline', className: 'max-md:h-11' })}><Link2 /> Generate link</DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-60">
            <DropdownMenuItem onClick={() => void generate('loan')}>Loan application link</DropdownMenuItem>
            <DropdownMenuItem onClick={() => void generate('approval')}>Approval document link</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
      {fresh && (
        <div className="space-y-2 rounded-lg border border-border bg-muted/50 p-3">
          <p className="text-xs">{FORM_LABEL[fresh.kind]} link, works until {formatDate(fresh.expires)}. Copy it now: it is not shown again, and a new one replaces it.</p>
          <div className="flex gap-2"><Input readOnly aria-label="Link to copy" value={fresh.url} onFocus={(e) => e.target.select()} />
            <Button onClick={async () => { if (await copyText(fresh.url)) toast.success('Link copied'); else toast.error('Could not copy. Select the link and copy it.'); }}><Copy /> Copy link</Button></div>
        </div>
      )}
      {!open.length && !forms.length && !fresh && <p className="text-xs text-muted-foreground">No active link. Generate one and send it to the student yourself.</p>}
      {open.length > 0 && <ul className="space-y-1.5 text-xs">{open.map((l) => (
        <li key={l.id} className="flex items-center gap-2"><span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{FORM_LABEL[l.kind]} link by {l.created_by_name ?? 'a former member'}, works until {formatDate(l.expires_at)}</span>
          <Button size="sm" variant="ghost" disabled={busy} onClick={() => void revoke(l.id, l.kind)}>Cancel link</Button></li>
      ))}</ul>}
      {forms.map((f) => (
        <details key={f.id} className="rounded-lg border border-border p-3 text-xs">
          <summary className="cursor-pointer font-medium">{FORM_LABEL[f.kind]} received {formatDate(f.created_at, true)}</summary>
          <dl className="mt-2 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1">{answersOf(f.kind, f.data).map((a) => <div key={a.id} className="contents"><dt className="text-muted-foreground">{a.label}</dt><dd className="min-w-0 [overflow-wrap:anywhere]">{a.value}</dd></div>)}</dl>
        </details>
      ))}
    </section>
  );
}
