'use client';

import { Button } from '@/components/ui/button';
import { addDays, formatDay, formatTime, istDay, istMoment, istTime } from '@/lib/ist';
import { DAILY_LIMIT, nextFreeDay, type DayCounts } from '@/lib/leads/leads';
import { DayPicker } from './day-picker';
import { Pick } from './fields';

const TIMES = Array.from({ length: 27 }, (_, i) => `${String(8 + Math.floor(i / 2)).padStart(2, '0')}:${i % 2 ? '30' : '00'}`);
const DEFAULT_TIME = '10:00';
const CHIPS = [{ label: 'Tomorrow', days: 1 }, { label: '+3 days', days: 3 }, { label: '+7 days', days: 7 }];

/** `counts` are the other follow-ups of the same person. `full` is true when this choice would be over the limit. */
export function FollowUpPicker({ value, onChange, counts, full, allowed, onAllow, isAdmin }: {
  value: string | null; onChange: (iso: string | null) => void; counts: DayCounts;
  full: boolean; allowed: boolean; onAllow: () => void; isAdmin: boolean;
}) {
  const today = istDay();
  const day = value ? istDay(value) : '';
  const time = value ? istTime(value) : DEFAULT_TIME;
  const pick = (d: string, t = time) => onChange(istMoment(d, t));
  const taken = day ? counts[day] ?? 0 : 0;
  const free = day ? nextFreeDay(counts, day < today ? today : day) : '';
  return (
    <div role="group" aria-label="Next follow-up" className="flex min-w-0 flex-col gap-1.5 sm:col-span-2">
      <span className="text-xs font-medium text-muted-foreground">Next follow-up</span>
      <div className="grid grid-cols-2 gap-2">
        <DayPicker label="Next follow-up" value={day} min={today} counts={counts} onChange={(d) => pick(d)} />
        <Pick aria-label="Follow-up time" value={time} disabled={!day} onChange={(e) => pick(day, e.target.value)}>
          {(TIMES.includes(time) ? TIMES : [...TIMES, time].sort()).map((t) => <option key={t} value={t}>{formatTime(t)}</option>)}
        </Pick>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {CHIPS.map((c) => <Button key={c.days} type="button" size="sm" variant={day === addDays(today, c.days) ? 'default' : 'outline'} onClick={() => pick(addDays(today, c.days))}>{c.label}</Button>)}
        {day && <Button type="button" size="sm" variant="ghost" onClick={() => onChange(null)}>Clear</Button>}
      </div>
      {day && !full && <p className="text-xs text-muted-foreground">{taken}/{DAILY_LIMIT} other follow-ups scheduled that day</p>}
      {full && (
        <div role="alert" className="flex flex-wrap items-center gap-2 rounded-lg bg-amber-500/10 px-3 py-2 text-xs text-amber-700 dark:text-amber-400">
          <span className="w-full">{taken}/{DAILY_LIMIT} scheduled that day, so {formatDay(day)} is full. {allowed ? 'It will be saved over the limit.' : `Next free day: ${formatDay(free)}.`}</span>
          {!allowed && <Button type="button" size="sm" onClick={() => pick(free)}>Use {formatDay(free)}</Button>}
          {!allowed && isAdmin && <Button type="button" size="sm" variant="outline" onClick={onAllow}>Schedule anyway</Button>}
        </div>
      )}
    </div>
  );
}
