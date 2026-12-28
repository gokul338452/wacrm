'use client';

import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { useNow } from '@/hooks/use-now';
import { dueOf, isLatest, type Lead } from '@/lib/leads/leads';
import { cn } from '@/lib/utils';

/** Small boxes with a number only. Each opens the Leads page with just those leads. */
export function LeadAlerts({ leads }: { leads: Lead[] | null }) {
  const now = useNow();
  const count = (due: 'urgent' | 'overdue') => (leads ?? []).filter((l) => dueOf(l, now) === due).length;
  const overdue = count('overdue');
  const boxes = [
    { id: 'urgent', label: 'Urgent leads', n: count('urgent'), color: 'bg-red-600' },
    ...(overdue ? [{ id: 'overdue', label: 'Overdue, not called', n: overdue, color: 'bg-red-900' }] : []),
    { id: 'latest', label: 'Latest leads', n: (leads ?? []).filter((l) => isLatest(l, now)).length, color: 'bg-green-700' },
  ];
  return (
    <section aria-label="Leads to call" className={cn('grid grid-cols-2 gap-2 lg:gap-3', boxes.length === 3 && 'sm:grid-cols-3')}>
      {boxes.map((b) => (
        <Link key={b.id} href={`/leads?status=${b.id}`} className={cn('flex min-h-14 min-w-0 items-center gap-2 rounded-xl px-3 py-2 text-white transition-opacity hover:opacity-90', b.color, boxes.length === 3 && b.id === 'latest' && 'max-sm:col-span-2')}>
          <span className="text-2xl font-bold tabular-nums">{leads ? b.n : '…'}</span>
          <span className="min-w-0 flex-1 text-sm leading-tight font-medium">{b.label}</span>
          <ChevronRight className="size-4 shrink-0" />
        </Link>
      ))}
    </section>
  );
}
