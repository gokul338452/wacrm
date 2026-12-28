'use client';

import { MessageCircle, Phone } from 'lucide-react';
import { MoreButton, useExpand } from '@/components/ui/expandable';
import { formatDate, formatTime, istDay, istTime } from '@/lib/ist';
import { describeActivity, type Lead, type LeadActivity } from '@/lib/leads/leads';
import { cn } from '@/lib/utils';

/** One activity: which lead, what happened, who did it and when. Tap the row for the lead, More for the full text. */
export function ActivityRow({ activity, lead, ready, onOpen, withDay }: {
  activity: LeadActivity; lead?: Lead; ready: boolean; onOpen: () => void; withDay?: boolean;
}) {
  const what = describeActivity(activity);
  const Icon = activity.action === 'call_opened' ? Phone : activity.action === 'whatsapp_opened' ? MessageCircle : null;
  const name = lead ? lead.name || lead.phone : ready ? 'Lead not available' : 'Loading';
  const by = activity.actor_name || 'System';
  const at = formatTime(istTime(activity.created_at));
  const { ref, open, canExpand, toggle } = useExpand<HTMLLIElement>(`${name}${what}${by}`);
  const cut = open ? 'block [overflow-wrap:anywhere] whitespace-pre-wrap' : 'block truncate';
  return (
    <li ref={ref} className="relative px-4 py-2.5 hover:bg-muted/60">
      <button type="button" disabled={!lead} onClick={onOpen} aria-label={`Open ${name}`} title={`${name}\n${what}`} className="absolute inset-0 outline-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset" />
      <div className="pointer-events-none relative text-sm">
        <div className="flex items-baseline gap-3">
          <span data-clamp className={cn('min-w-0 flex-1 font-medium text-foreground', cut)}>{name}</span>
          <time dateTime={activity.created_at} title={formatDate(activity.created_at, true)} className="shrink-0 text-xs text-muted-foreground tabular-nums">
            {withDay && istDay(activity.created_at) !== istDay() ? formatDate(activity.created_at) : at}
          </time>
        </div>
        <span data-clamp className={cn(Icon ? 'font-medium text-green-700 dark:text-green-400' : 'text-muted-foreground', cut)}>{Icon && <Icon className="mr-1.5 inline size-3.5" />}{what}</span>
        <div className="flex items-start gap-3 text-xs text-muted-foreground">
          <span data-clamp className={cn('min-w-0 flex-1', cut)}>By {by}</span>
          {canExpand && <MoreButton open={open} onClick={toggle} className="pointer-events-auto" />}
        </div>
      </div>
    </li>
  );
}
