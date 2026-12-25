import { describe, expect, it } from 'vitest';
import { duration, memberDays, type Attendance, type Usage } from './days';

const signIn: Attendance = { user_id: 'left', member_name: 'Old Staff', day: '2026-12-24', sign_in_at: '2026-12-24T03:30:00Z', sign_out_at: null };
const seen: Usage = { user_id: 's1', member_name: 'Staff One', day: '2026-12-25', first_seen_at: '2026-12-25T03:30:00Z', last_active_at: '2026-12-25T03:30:00Z', active_seconds: 60 };

describe('team days', () => {
  it('lists the whole team today, staff first, and keeps the name of someone who left', () => {
    const rows = memberDays([signIn], [seen], [{ id: 'o', name: 'Owner', role: 'owner' }, { id: 's1', name: 'Staff One', role: 'agent' }], '2026-12-25');
    expect(rows.map((r) => [r.day, r.name])).toEqual([['2026-12-25', 'Staff One'], ['2026-12-25', 'Owner'], ['2026-12-24', 'Old Staff']]);
    expect(rows[0].usage).toBe(seen);
    expect(rows[0].attendance).toBeNull();
  });
  it('writes time in the app', () => {
    expect([0, 59, 60, 3599, 4500].map(duration)).toEqual(['0 min', '0 min', '1 min', '59 min', '1 h 15 min']);
  });
});
