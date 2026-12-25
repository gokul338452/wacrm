'use client';

import { useCallback, useEffect, useState } from 'react';
import { ExpandableText } from '@/components/ui/expandable';
import { createClient } from '@/lib/supabase/client';
import { describeActivity, formatDate, type Lead, type LeadActivity } from '@/lib/leads/leads';

export const ACTIVITY_COLUMNS = 'id,lead_id,action,details,actor_name,created_at';

export function LeadTimeline({ lead, version }: { lead: Lead; version: number }) {
  const [log, setLog] = useState<LeadActivity[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [all, setAll] = useState(false);
  const load = useCallback(() => {
    void createClient().from('lead_activity').select(ACTIVITY_COLUMNS).eq('lead_id', lead.id)
      .order('created_at', { ascending: false }).order('id').limit(200).then(({ data, error }) => {
        setFailed(!!error);
        if (!error) setLog((data ?? []) as LeadActivity[]);
      });
  }, [lead.id]);
  // updated_at is not needed: every save goes through `version`.
  useEffect(load, [load, version]);
  const shown = all ? log : log?.slice(0, 10);
  return (
    <section aria-label="Activity">
      <h3 className="mb-2 text-sm font-semibold">Activity</h3>
      {failed && <button type="button" className="text-xs text-destructive underline" onClick={load}>Could not load activity. Try again</button>}
      {!log && !failed && <p className="text-xs text-muted-foreground">Loading activity</p>}
      {log && (
        <ol className="space-y-3 border-l border-border pl-3 text-xs">
          {shown!.map((a) => (
            <li key={a.id}>
              <ExpandableText text={describeActivity(a)} className="text-foreground" />
              <span className="block [overflow-wrap:anywhere] text-muted-foreground">{a.actor_name || 'System'}, {formatDate(a.created_at, true)}</span>
            </li>
          ))}
          {(all || log.length <= 10) && !log.some((a) => a.action === 'lead_created') && (
            <li><span className="block text-foreground">Enquiry received</span><span className="block text-muted-foreground">{formatDate(lead.created_at)}</span></li>
          )}
        </ol>
      )}
      {log && log.length > 10 && !all && <button type="button" className="mt-2 min-h-11 text-xs text-primary underline md:min-h-0" onClick={() => setAll(true)}>Show all {log.length}</button>}
    </section>
  );
}
