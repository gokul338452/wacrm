'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Pick } from '@/components/leads/fields';
import { LeadDialog } from '@/components/leads/lead-dialog';
import { ACTIVITY_COLUMNS } from '@/components/leads/lead-timeline';
import { Button } from '@/components/ui/button';
import { useLeads } from '@/hooks/use-leads';
import { formatDate, formatDay, formatTime, istDay, istTime } from '@/lib/ist';
import { describeActivity, type LeadActivity } from '@/lib/leads/leads';
import { createClient } from '@/lib/supabase/client';

const PAGE = 50;
const KINDS: { id: string; label: string; actions: string[] }[] = [
  { id: 'notes', label: 'Notes', actions: ['note_updated'] },
  { id: 'stage', label: 'Status and stage', actions: ['status_changed', 'stage_changed'] },
  { id: 'admission', label: 'Admissions', actions: ['admission_recorded'] },
  { id: 'followup', label: 'Follow-ups, calls and WhatsApp', actions: ['followup_set', 'followup_cleared', 'followup_limit_override', 'call_opened', 'whatsapp_opened'] },
  { id: 'assign', label: 'Assignment', actions: ['lead_assigned', 'lead_unassigned'] },
  { id: 'forms', label: 'Student forms and links', actions: ['link_generated', 'link_revoked', 'form_submitted'] },
  { id: 'lead', label: 'Lead created, edited or removed', actions: ['lead_created', 'details_updated', 'lead_disabled', 'lead_enabled', 'lead_moved_to_trash', 'lead_restored'] },
];

/** The database returns only activity on leads this person may see. */
export default function ActivityPage() {
  const { leads, reload, sources, reasons, staff, isAdmin } = useLeads();
  const [rows, setRows] = useState<LeadActivity[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [more, setMore] = useState(false);
  const [limit, setLimit] = useState(PAGE);
  const [kind, setKind] = useState('');
  const [who, setWho] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const request = useRef(0);

  const load = useCallback(async () => {
    const n = ++request.current;
    let query = createClient().from('lead_activity').select(ACTIVITY_COLUMNS);
    const actions = KINDS.find((k) => k.id === kind)?.actions;
    if (actions) query = query.in('action', actions);
    if (who) query = query.eq('actor', who);
    const { data, error } = await query.order('created_at', { ascending: false }).order('id').range(0, limit);
    if (n !== request.current) return;
    setFailed(!!error);
    if (error) return;
    setMore((data ?? []).length > limit);
    setRows(((data ?? []) as LeadActivity[]).slice(0, limit));
  }, [kind, who, limit]);
  // Leads refresh live, so their changes bring the activity up to date too.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { void load(); }, [load, leads]);

  const days = [...new Set((rows ?? []).map((r) => istDay(r.created_at)))];
  const open = leads?.find((l) => l.id === openId);
  return (
    <div className="flex h-full flex-col gap-3">
      <div className="shrink-0"><h1 className="text-2xl font-bold tracking-tight">Activity</h1>
        <p className="mt-1 text-sm text-muted-foreground">{isAdmin ? 'Everything the team did on leads. Times are in India time.' : 'Everything done on your leads. Times are in India time.'}</p></div>
      <div className="flex shrink-0 flex-wrap gap-2">
        <Pick aria-label="Type of activity" className="w-56" value={kind} onChange={(e) => { setKind(e.target.value); setLimit(PAGE); }}>
          <option value="">All activity</option>{KINDS.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}
        </Pick>
        {isAdmin && <Pick aria-label="Team member" className="w-44" value={who} onChange={(e) => { setWho(e.target.value); setLimit(PAGE); }}>
          <option value="">Everyone</option>{staff.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </Pick>}
      </div>
      <div data-scroll className="min-h-40 flex-1 overflow-y-auto overscroll-contain">
        {failed && <button className="text-sm text-destructive underline" onClick={() => void load()}>Could not load activity. Try again</button>}
        {!rows && !failed && <p className="text-sm text-muted-foreground">Loading activity</p>}
        {rows?.length === 0 && <p className="py-10 text-center text-sm text-muted-foreground">No activity yet. Every save on a lead from now on appears here.</p>}
        {days.map((day) => (
          <section key={day} className="mb-4">
            <h2 className="sticky top-0 z-10 bg-background py-1.5 text-xs font-semibold text-muted-foreground">{day === istDay() ? `Today, ${formatDay(day)}` : formatDay(day)}</h2>
            <ul className="divide-y divide-border rounded-xl border border-border bg-card">
              {rows!.filter((r) => istDay(r.created_at) === day).map((r) => {
                const lead = leads?.find((l) => l.id === r.lead_id);
                return (
                  <li key={r.id}>
                    <button type="button" disabled={!lead} onClick={() => setOpenId(r.lead_id)} className="flex w-full gap-3 px-3 py-2.5 text-left hover:bg-muted/60">
                      <time dateTime={r.created_at} title={formatDate(r.created_at, true)} className="w-16 shrink-0 text-xs text-muted-foreground tabular-nums">{formatTime(istTime(r.created_at))}</time>
                      <span className="min-w-0 flex-1 text-sm">
                        <span className="block truncate font-medium text-foreground">{lead ? lead.name || lead.phone : leads ? 'Lead not available' : ''}</span>
                        <span className="line-clamp-2 break-words text-muted-foreground">{describeActivity(r)}</span>
                        <span className="block text-xs text-muted-foreground">By {r.actor_name || 'System'}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
        {more && <Button variant="outline" size="lg" onClick={() => setLimit(limit + PAGE)}>Show more</Button>}
      </div>
      {open && <LeadDialog key={open.id} lead={open} leads={leads!} onClose={() => setOpenId(null)} onSaved={reload} sources={sources} reasons={reasons} staff={staff} isAdmin={isAdmin} />}
    </div>
  );
}
