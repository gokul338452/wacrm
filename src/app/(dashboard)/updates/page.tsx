'use client';

import { useState } from 'react';
import { Copy, ExternalLink } from 'lucide-react';
import { toast } from 'sonner';
import { Pick } from '@/components/leads/fields';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { logContact, useLeads } from '@/hooks/use-leads';
import { copyText } from '@/lib/copy-text';
import { addDays, formatDay, istDay } from '@/lib/ist';
import { statusOf } from '@/lib/leads/leads';
import { dialNumber } from '@/lib/leads/phone';
import { DAILY_DRAFTS, updateText, updatesFor } from '@/lib/leads/updates';

/** Draft messages only. Nothing here sends: a person copies the text or opens WhatsApp Web and presses send there. */
export default function UpdatesPage() {
  const { leads, failed, reload, staff } = useLeads();
  const today = istDay();
  const [day, setDay] = useState(today);
  const groups = updatesFor(leads ?? [], day);
  const nameOf = (id: string | null) => (id ? staff.find((s) => s.id === id)?.name ?? 'Former member' : 'Unassigned leads');
  return (
    <div className="mx-auto flex h-full w-full max-w-7xl flex-col gap-3">
      <div className="shrink-0"><h1 className="text-2xl font-bold tracking-tight">Daily updates</h1>
        <p className="mt-1 text-sm text-muted-foreground">University update drafts for leads who did not pick up or are not interested, up to {DAILY_DRAFTS} a day per person. Nothing is sent from here.</p></div>
      <Pick aria-label="Day" className="w-52 shrink-0" value={day} onChange={(e) => setDay(e.target.value)}>
        {Array.from({ length: 7 }, (_, i) => addDays(today, i)).map((d, i) => <option key={d} value={d}>{i === 0 ? `Today, ${formatDay(d)}` : i === 1 ? `Tomorrow, ${formatDay(d)}` : formatDay(d)}</option>)}
      </Pick>
      <div data-scroll className="min-h-40 flex-1 space-y-5 overflow-y-auto overscroll-contain">
        {!leads && (failed ? <button className="text-sm text-destructive underline" onClick={() => void reload()}>Could not load leads. Try again</button> : <p className="text-sm text-muted-foreground">Loading drafts</p>)}
        {leads && !groups.length && <p className="py-10 text-center text-sm text-muted-foreground">No leads need an update.</p>}
        {groups.map((g) => (
          <section key={g.assignee ?? 'none'} className="space-y-2">
            <h2 className="text-sm font-semibold">{nameOf(g.assignee)} <span className="font-normal text-muted-foreground">{g.leads.length} of {g.total}</span></h2>
            <ul className="grid gap-3 xl:grid-cols-2">{g.leads.map((l) => {
              const text = updateText(l);
              return (
                <li key={l.id} className="space-y-3 rounded-xl border border-border bg-card p-4">
                  <div className="flex items-start justify-between gap-2"><span className="min-w-0"><span className="block truncate text-sm font-semibold">{l.name || l.phone}</span><span className="text-xs text-muted-foreground">{l.phone}, {statusOf(l.status).label}</span></span><Badge variant="outline">Draft</Badge></div>
                  <p className="text-sm [overflow-wrap:anywhere] whitespace-pre-wrap text-muted-foreground">{text}</p>
                  <div className="flex flex-wrap gap-2">
                    <Button className="max-md:h-11" variant="outline" onClick={async () => { if (await copyText(text)) toast.success('Text copied'); else toast.error('Could not copy. Select the text and copy it.'); }}><Copy /> Copy text</Button>
                    <a className={buttonVariants({ variant: 'ghost', className: 'max-md:h-11' })} target="_blank" rel="noreferrer" href={`https://web.whatsapp.com/send?phone=${dialNumber(l.phone)}&text=${encodeURIComponent(text)}`} onClick={() => logContact(l.id, 'whatsapp')}><ExternalLink /> Open WhatsApp Web later</a>
                  </div>
                </li>
              );
            })}</ul>
          </section>
        ))}
      </div>
    </div>
  );
}
