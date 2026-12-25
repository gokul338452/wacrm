'use client';

import { useCallback, useEffect, useState } from 'react';
import { addDays, istDay } from '@/lib/ist';
import { createClient } from '@/lib/supabase/client';
import type { Attendance, Usage } from '@/lib/team/days';

/** Attendance and time in the app for the last `days` days. The database returns only what this person may see. */
export function useTeamDays(days = 1) {
  const [data, setData] = useState<{ attendance: Attendance[]; usage: Usage[]; today: string } | null>(null);
  const [failed, setFailed] = useState(false);
  const load = useCallback(async () => {
    const today = istDay();
    const from = addDays(today, 1 - days);
    const db = createClient();
    const [a, u] = await Promise.all([
      db.from('attendance').select('user_id,member_name,day,sign_in_at,sign_out_at').gte('day', from).order('day', { ascending: false }).limit(1000),
      db.from('staff_usage').select('user_id,member_name,day,first_seen_at,last_active_at,active_seconds').gte('day', from).order('day', { ascending: false }).limit(1000),
    ]);
    setFailed(!!(a.error || u.error));
    if (!a.error && !u.error) setData({ attendance: a.data as Attendance[], usage: u.data as Usage[], today });
  }, [days]);
  useEffect(() => {
    // The first beat of the day is written just after the page opens, so look again shortly after.
    const first = window.setTimeout(() => void load(), 0);
    const second = window.setTimeout(() => void load(), 3_000);
    const tick = window.setInterval(() => { if (document.visibilityState === 'visible') void load(); }, 60_000);
    return () => { window.clearTimeout(first); window.clearTimeout(second); window.clearInterval(tick); };
  }, [load]);
  return { data, failed, reload: load };
}
