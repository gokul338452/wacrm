'use client';

import { useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { addDays, formatDay, istDay, monthLabel } from '@/lib/ist';
import { DAILY_LIMIT, type DayCounts } from '@/lib/leads/leads';
import { cn } from '@/lib/utils';

const WEEK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const shiftMonth = (first: string, by: 1 | -1) => `${addDays(first, by === 1 ? 32 : -1).slice(0, 7)}-01`;

/** A date button that always reads "Select date" or "26 Dec 2026". Days are "2026-12-26" strings. */
export function DayPicker({ value, onChange, min, counts, label }: {
  value: string; onChange: (day: string) => void; min?: string; counts?: DayCounts; label: string;
}) {
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(`${(value || istDay()).slice(0, 7)}-01`);
  const lead = (new Date(`${month}T00:00:00Z`).getUTCDay() + 6) % 7;
  const days = Array.from({ length: 31 }, (_, i) => addDays(month, i)).filter((d) => d.slice(0, 7) === month.slice(0, 7));
  return (
    <Popover open={open} onOpenChange={(o) => { setOpen(o); if (o) setMonth(`${(value || istDay()).slice(0, 7)}-01`); }}>
      <PopoverTrigger render={<Button type="button" variant="outline" className="h-11 w-full justify-start md:h-9 font-normal" aria-label={`${label}: ${value ? formatDay(value) : 'Select date'}`} />}>
        <CalendarDays className="text-muted-foreground" />
        <span className={cn(!value && 'text-muted-foreground')}>{value ? formatDay(value) : 'Select date'}</span>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-72">
        <div className="flex items-center justify-between">
          <Button type="button" variant="ghost" size="icon-sm" aria-label="Previous month" onClick={() => setMonth(shiftMonth(month, -1))}><ChevronLeft /></Button>
          <span className="text-sm font-semibold">{monthLabel(month)}</span>
          <Button type="button" variant="ghost" size="icon-sm" aria-label="Next month" onClick={() => setMonth(shiftMonth(month, 1))}><ChevronRight /></Button>
        </div>
        <div className="grid grid-cols-7 gap-1 text-center">
          {WEEK.map((w) => <span key={w} className="text-[10px] text-muted-foreground">{w}</span>)}
          {days.map((d, i) => {
            const n = counts?.[d] ?? 0;
            return (
              <button key={d} type="button" disabled={!!min && d < min} style={i ? undefined : { gridColumnStart: lead + 1 }}
                aria-label={`${formatDay(d)}${counts ? `, ${n} of ${DAILY_LIMIT} scheduled` : ''}`} aria-pressed={d === value}
                onClick={() => { onChange(d); setOpen(false); }}
                className={cn('flex h-11 flex-col md:h-9 items-center justify-center rounded-md text-sm leading-none hover:bg-muted disabled:pointer-events-none disabled:opacity-35',
                  d === istDay() && 'ring-1 ring-primary/50', d === value && 'bg-primary text-primary-foreground hover:bg-primary')}>
                {Number(d.slice(8))}
                {n > 0 && <span className={cn('mt-0.5 text-[9px]', d === value ? 'text-primary-foreground' : n >= DAILY_LIMIT ? 'font-semibold text-destructive' : 'text-muted-foreground')}>{n}/{DAILY_LIMIT}</span>}
              </button>
            );
          })}
        </div>
      </PopoverContent>
    </Popover>
  );
}
