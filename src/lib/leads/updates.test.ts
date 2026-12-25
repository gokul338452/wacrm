import { describe, expect, it } from 'vitest';
import { addDays } from '@/lib/ist';
import type { Lead } from './leads';
import { updateText, updatesFor } from './updates';

const lead = (n: number, patch: Partial<Lead> = {}) => ({ id: String(n).padStart(3, '0'), status: 'not_picked_up', stage: null, assigned_to: null, disabled: false, deleted_at: null, ...patch }) as Lead;

describe('daily university updates', () => {
  it('gives each person at most five a day and reaches everyone before repeating', () => {
    const leads = Array.from({ length: 12 }, (_, i) => lead(i)).concat(Array.from({ length: 7 }, (_, i) => lead(50 + i, { assigned_to: 's1', status: 'not_interested' })));
    const seen = new Set<string>();
    for (let d = 0; d < 3; d++) for (const g of updatesFor(leads, addDays('2026-12-25', d))) {
      expect(g.leads.length).toBeLessThanOrEqual(5);
      expect(g.leads.length).toBeGreaterThan(0);
      g.leads.forEach((l) => { expect(l.assigned_to).toBe(g.assignee); if (!g.assignee) expect(seen.has(l.id)).toBe(false); seen.add(l.id); });
    }
    expect(seen.size).toBe(19);
  });
  it('leaves out open, converted, disabled, trashed and wrong-number leads', () => {
    expect(updatesFor([lead(1, { status: 'interested' }), lead(2, { status: 'admission_done' }), lead(3, { disabled: true }), lead(4, { deleted_at: '2026-12-01' }), lead(5, { stage: 'wrong_number' })], '2026-12-25')).toEqual([]);
  });
  it('fills every placeholder, also when details are missing', () => {
    expect(updateText({ name: 'Anu', university: 'GLA University', course: 'MBA' })).toMatch(/Anu[\s\S]*MBA[\s\S]*GLA University/);
    expect(updateText({ name: null, university: null, course: null })).not.toMatch(/[{}]|null/);
  });
});
