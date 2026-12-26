'use client';

import { useMemo, useState } from 'react';
import { Copy, Search } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useLeads } from '@/hooks/use-leads';
import { copyText } from '@/lib/copy-text';
import { SEGMENTS, UNKNOWN, audienceDraft, audiencesFrom, byUniversity, searchMembers, type SegmentId, type University } from '@/lib/leads/audiences';
import { STAGES, stageOf, statusOf, type Lead } from '@/lib/leads/leads';
import { cn } from '@/lib/utils';

const stageLabel = (l: Lead) => {
  const stage = stageOf(l);
  return stage && STAGES[stage] ? `${statusOf(l.status).label}, ${STAGES[stage].label}` : statusOf(l.status).label;
};
const COLUMNS = 'md:grid md:grid-cols-[1.4fr_1fr_1.3fr_1fr_1.2fr] md:gap-3';
const picked = (on: boolean) => (on ? 'border-primary bg-primary/10' : 'border-border bg-card hover:bg-muted/60');
const focus = 'outline-none focus-visible:ring-3 focus-visible:ring-ring/50';

/** Who each kind of update is for, with wording to review. Sending is OFF: nothing here sends or creates a broadcast. */
export function BroadcastAudiences() {
  const { leads, failed, reload } = useLeads();
  const audiences = useMemo(() => audiencesFrom(leads ?? []), [leads]);
  const [segment, setSegment] = useState<SegmentId>('converted');
  /** Converted only. Undefined is every university, null is Unknown. */
  const [university, setUniversity] = useState<University | null | undefined>(undefined);
  const [query, setQuery] = useState('');

  const members = audiences[segment];
  const inGroup = segment === 'converted' && university !== undefined ? members.filter((m) => m.university === university) : members;
  const shown = searchMembers(inGroup, query);
  const draft = audienceDraft(segment, university ?? null);
  const open = (id: SegmentId) => { setSegment(id); setUniversity(undefined); setQuery(''); };

  return (
    <section aria-label="Broadcast audiences" className="space-y-3">
      <div>
        <div className="flex flex-wrap items-center gap-2"><h2 className="text-base font-semibold">Broadcast audiences</h2><Badge variant="outline">Sending OFF</Badge></div>
        <p className="mt-1 text-sm text-muted-foreground">Leads grouped for updates, with a draft message for each group. Nothing can be sent from here.</p>
      </div>
      {!leads && (failed
        ? <button type="button" className="text-sm text-destructive underline" onClick={() => void reload()}>Could not load leads. Try again</button>
        : <p className="text-sm text-muted-foreground">Loading audiences</p>)}
      {leads && <>
        <div className="grid gap-3 sm:grid-cols-3">
          {SEGMENTS.map((s) => (
            <button key={s.id} type="button" aria-pressed={segment === s.id} onClick={() => open(s.id)} className={cn('rounded-xl border p-4 text-left', focus, picked(segment === s.id))}>
              <span className="block text-sm font-semibold">{s.label}</span>
              <span className="mt-1 block text-2xl font-bold tabular-nums">{audiences[s.id].length}</span>
              <span className="mt-1 block text-xs text-muted-foreground">{s.about}</span>
            </button>
          ))}
        </div>

        {segment === 'converted' && (
          <div role="group" aria-label="University" className="flex flex-wrap gap-2">
            {[{ university: undefined, count: members.length }, ...byUniversity(members)].map((u) => (
              <button key={u.university ?? String(u.university)} type="button" aria-pressed={university === u.university} onClick={() => setUniversity(u.university)}
                className={cn('min-h-11 rounded-full border px-3 text-sm md:min-h-8', focus, picked(university === u.university))}>
                {u.university === undefined ? 'All' : u.university ?? UNKNOWN} <span className="font-semibold tabular-nums">{u.count}</span>
              </button>
            ))}
          </div>
        )}

        <div className="grid items-start gap-3 lg:grid-cols-3">
          <div className="min-w-0 rounded-xl border border-border bg-card lg:col-span-2">
            <div className="flex flex-wrap items-center gap-3 border-b border-border p-3">
              <div className="relative min-w-0 flex-1"><Search aria-hidden className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input type="search" aria-label="Search this audience" placeholder="Search name, phone or course" value={query} onChange={(e) => setQuery(e.target.value)} className="pl-8 max-md:h-11" /></div>
              <span aria-live="polite" className="shrink-0 text-xs text-muted-foreground tabular-nums">{shown.length} of {inGroup.length}</span>
            </div>
            <div aria-hidden className={cn('hidden border-b border-border px-4 py-2 text-xs font-medium text-muted-foreground', COLUMNS)}><span>Name</span><span>Phone</span><span>Stage</span><span>Course</span><span>University</span></div>
            {shown.length === 0
              ? <p className="py-10 text-center text-sm text-muted-foreground">{query ? 'No one matches this search.' : 'No one in this group.'}</p>
              : <ul tabIndex={0} aria-label="Members" className={cn('max-h-96 divide-y divide-border overflow-y-auto', focus)}>{shown.map(({ lead: l, university: u }) => (
                  <li key={l.id} className={cn('space-y-0.5 px-4 py-2.5 text-sm [overflow-wrap:anywhere] md:space-y-0', COLUMNS)}>
                    <span className="block font-semibold">{l.name || 'No name'}</span>
                    <span className="block tabular-nums">{l.phone}</span>
                    <span className="block text-muted-foreground">{stageLabel(l)}</span>
                    <span className="block text-muted-foreground">{l.course || 'No course'}</span>
                    <span className="block text-muted-foreground">{u ?? UNKNOWN}</span>
                  </li>
                ))}</ul>}
          </div>

          <div className="space-y-3 rounded-xl border border-border bg-card p-4">
            <div className="flex items-start justify-between gap-2"><h3 className="text-sm font-semibold">{SEGMENTS.find((s) => s.id === segment)!.label} message</h3><Badge variant="outline" className="shrink-0">Draft</Badge></div>
            <p className="text-sm whitespace-pre-wrap text-muted-foreground">{draft ?? (university === null
              ? 'No draft for this group. Add the university to these leads first.'
              : 'Choose a university above to see its draft.')}</p>
            <div className="flex flex-wrap gap-2">
              {draft && <Button className="max-md:h-11" variant="outline" size="sm" onClick={async () => { if (await copyText(draft)) toast.success('Text copied'); else toast.error('Could not copy. Select the text and copy it.'); }}><Copy /> Copy text</Button>}
              <Button className="max-md:h-11" size="sm" disabled>Send</Button>
            </div>
            <p className="text-xs text-muted-foreground">Sending OFF. WhatsApp is not connected.</p>
          </div>
        </div>
      </>}
    </section>
  );
}
