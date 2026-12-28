'use client';

import { Button } from '@/components/ui/button';
import { addDays, formatTime, istDay, istMoment, istTime } from '@/lib/ist';
import type { DayCounts } from '@/lib/leads/leads';
import { DayPicker } from './day-picker';
import { Pick } from './fields';

const TIMES = Array.from({ length: 27 }, (_, i) => `${String(8 + Math.floor(i / 2)).padStart(2, '0')}:${i % 2 ? '30' : '00'}`);
const DEFAULT_TIME = '10:00';
const CHIPS = [{ label: 'Tomorrow', days: 1 }, { label: '+3 days', days: 3 }, { label: '+7 days', days: 7 }];

/** `counts` are the other follow-ups of the same person. */
export function FollowUpPicker({ value, onChange, counts }: {
  value: string | null; onChange: (iso: string | null) => void; counts: DayCounts;
}) {
  const today = istDay();
  const day = value ? istDay(value) : '';
  const time = value ? istTime(value) : DEFAULT_TIME;
  const pick = (d: string, t = time) => onChange(istMoment(d, t));
  const taken = day ? counts[day] ?? 0 : 0;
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
      {taken > 0 && <p className="text-xs text-muted-foreground">{taken} other {taken === 1 ? 'follow-up' : 'follow-ups'} that day</p>}
    </div>
  );
}
