import { describe, expect, it } from 'vitest';
import { cleanPhone, dialNumber, dueOf, followupForStage, stagesFor } from './leads';

const now = new Date(2026, 11, 25, 15, 0);
describe('leads', () => {
  it('cleans Indian mobile numbers', () => {
    expect(cleanPhone('+91 98765 43210')).toBe('9876543210');
    expect(cleanPhone('09876543210')).toBe('9876543210');
    expect(cleanPhone('12345')).toBeNull();
    expect(dialNumber('9876543210')).toBe('919876543210');
  });
  it('sorts follow-ups by due day', () => {
    const l = (d: Date | null, status = 'follow_up' as const) => ({ status, disabled: false, next_followup: d && d.toISOString() });
    expect(dueOf(l(new Date(2026, 11, 24, 23)), now)).toBe('overdue');
    expect(dueOf(l(new Date(2026, 11, 25, 9)), now)).toBe('today');
    expect(dueOf(l(new Date(2026, 11, 26, 0)), now)).toBe('upcoming');
    expect(dueOf(l(null), now)).toBe('none');
    expect(dueOf({ ...l(null), status: 'admission_done' }, now)).toBeNull();
  });
  it('suggests a follow-up from the stage', () => {
    expect(new Date(followupForStage('deciding', now)!)).toEqual(new Date(2026, 11, 28, 10));
    expect(new Date(followupForStage('busy', now)!)).toEqual(new Date(2026, 11, 25, 18));
    expect(followupForStage('call_back', now)).toBeNull();
    expect(stagesFor('admission_done')).toEqual([]);
  });
});
