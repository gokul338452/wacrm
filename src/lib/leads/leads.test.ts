import { describe, expect, it } from 'vitest';
import { addDays, formatDate, istDay, istMoment } from '@/lib/ist';
import { STAGES, addedBetween, boardColumns, dayCounts, describeActivity, dueOf, followupForStage, followupProgress, isLatest, matchesSearch, moveTo, stagesFor, type Lead } from './leads';

const at = (day: string, time: string) => new Date(istMoment(day, time));
const now = at('2026-12-25', '15:00');
const lead = (p: Partial<Lead>) => ({ id: 'x', status: 'interested', stage: null, assigned_to: null, next_followup: null, disabled: false, deleted_at: null, ...p }) as Lead;
describe('leads', () => {
  it('sorts follow-ups against the live time', () => {
    const l = (day: string, time: string, p: Partial<Lead> = {}) => dueOf(lead({ status: 'follow_up', next_followup: istMoment(day, time), ...p }), now);
    expect(l('2026-12-24', '23:59')).toBe('overdue');
    expect(l('2026-12-25', '14:00')).toBe('overdue');
    expect(l('2026-12-25', '14:01')).toBe('urgent');
    expect(l('2026-12-25', '15:00')).toBe('urgent');
    expect(l('2026-12-25', '15:01')).toBe('today');
    expect(l('2026-12-26', '00:00')).toBe('upcoming');
    expect(dueOf(lead({}), now)).toBe('none');
    for (const p of [{ status: 'admission_done' as const }, { disabled: true }, { deleted_at: now.toISOString() }]) expect(l('2026-12-25', '10:00', p)).toBeNull();
  });
  it('stops marking a lead once it is called after its time', () => {
    const l = (last: string) => dueOf(lead({ next_followup: istMoment('2026-12-25', '10:00'), last_followup_at: istMoment('2026-12-25', last) }), now);
    expect(l('10:05')).toBe('called');
    expect(l('09:00')).toBe('overdue');
  });
  it('treats a lead marked urgent as urgent all day, then overdue', () => {
    const l = (day: string, time: string) => dueOf(lead({ note: 'URGENT FOLLOW-UP: call today.', next_followup: istMoment(day, time) }), now);
    expect(l('2026-12-25', '18:00')).toBe('urgent');
    expect(l('2026-12-25', '10:00')).toBe('overdue');
    expect(l('2026-12-27', '10:00')).toBe('upcoming');
  });
  it('keeps open leads from the last seven India days as latest', () => {
    const on = (d: string, time: string, p: Partial<Lead> = {}) => isLatest(lead({ created_at: istMoment(d, time), ...p }), now);
    expect(on('2026-12-25', '14:00')).toBe(true);
    expect(on('2026-12-19', '00:00')).toBe(true);
    expect(on('2026-12-18', '23:59')).toBe(false);
    // A call, note or date change takes it out at once.
    expect(on('2026-12-25', '14:00', { handled_at: now.toISOString() })).toBe(false);
    expect(on('2026-12-25', '14:00', { status: 'admission_done' })).toBe(false);
    expect(on('2026-12-25', '14:00', { disabled: true })).toBe(false);
    expect(on('2026-12-25', '14:00', { deleted_at: now.toISOString() })).toBe(false);
  });
  it('writes the time until the caller was back', () => {
    const call = (seconds?: number) => describeActivity({ action: 'call_opened', details: { seconds } });
    expect(call()).toBe('Call started');
    expect(call(45)).toBe('Call started, back in the CRM after 45 sec');
    expect(call(200)).toBe('Call started, back in the CRM after 3 min 20 sec');
    expect(call(120)).toBe('Call started, back in the CRM after 2 min');
  });
  it('finds leads by the India day they were added', () => {
    const l = { created_at: '2026-12-24T18:30:00Z' }; // 25 Dec, midnight in India
    expect(addedBetween(l, '2026-12-25', '2026-12-25')).toBe(true);
    expect(addedBetween(l, '', '2026-12-24')).toBe(false);
    expect(addedBetween(l, '2026-12-26', '')).toBe(false);
    expect(addedBetween(l, '', '')).toBe(true);
  });
  it('counts follow-ups done, due and overdue today without counting a lead twice', () => {
    const today = now.toISOString();
    expect(followupProgress([
      lead({ next_followup: istMoment('2026-12-24', '10:00') }),
      lead({ next_followup: istMoment('2026-12-25', '18:00'), last_followup_at: today }),
      lead({ next_followup: istMoment('2026-12-27', '10:00'), last_followup_at: today }),
      lead({ status: 'admission_done', last_followup_at: today }),
      lead({ last_followup_at: istMoment('2026-12-24', '10:00') }),
      lead({ last_followup_at: today, deleted_at: today }),
    ], now)).toEqual({ overdue: 1, urgent: 0, today: 1, done: 2 });
    expect(followupProgress([], now)).toEqual({ overdue: 0, urgent: 0, today: 0, done: 0 });
  });
  it('suggests a follow-up from the stage', () => {
    expect(followupForStage('deciding', now)).toBe(istMoment('2026-12-28', '10:00'));
    expect(followupForStage('busy', now)).toBe(istMoment('2026-12-25', '18:00'));
    expect(followupForStage('call_back', now)).toBeNull();
    expect(stagesFor('admission_done')).toEqual([{ id: 'converted', label: 'Converted' }]);
  });
  it('writes dates in India time as "26 Dec 2026"', () => {
    expect(formatDate('2026-12-25T18:30:00Z')).toBe('26 Dec 2026');
    expect(formatDate('2026-12-25T18:29:00Z', true)).toBe('25 Dec 2026, 11:59 PM');
    expect(formatDate(null)).toBe('');
    expect(istDay('2026-12-31T18:30:00Z')).toBe('2027-01-01');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  });
  it('counts follow-ups per person per day, with no limit', () => {
    const on = (d: string, p: Partial<Lead> = {}) => lead({ next_followup: istMoment(d, '10:00'), assigned_to: 'a', ...p });
    const full = Array.from({ length: 5 }, (_, i) => on('2026-12-28', { id: `l${i}` }));
    const all = [...full, on('2026-12-28', { assigned_to: 'b' }), on('2026-12-29'), on('2026-12-28', { status: 'admission_done' }), on('2026-12-28', { disabled: true })];
    expect(dayCounts(all, 'a')).toEqual({ '2026-12-28': 5, '2026-12-29': 1 });
    expect(dayCounts(all, 'a', 'l0')['2026-12-28']).toBe(4);
  });
  it('puts every lead in one pipeline column', () => {
    const all = [lead({}), lead({ stage: 'processing' }), lead({ status: 'admission_done' }), lead({ status: 'admission_done', stage: 'converted' }), lead({ status: 'not_interested' }), lead({ status: 'follow_up', stage: 'deciding' }), lead({ status: 'not_picked_up' })];
    const cols = boardColumns(all);
    expect(cols.reduce((n, c) => n + c.leads.length, 0)).toBe(all.length);
    expect(cols.find((c) => c.id === 'converted')!.leads).toHaveLength(2);
    expect(cols.map((c) => c.id).slice(-3)).toEqual(['processing', 'converted', 'not_interested']);
    expect(cols.some((c) => c.id === 'deciding')).toBe(true);
    expect(cols.some((c) => c.id === 'busy')).toBe(false);
  });
  it('moves a lead to a stage its status allows', () => {
    expect(moveTo('converted', lead({}))).toEqual({ status: 'admission_done', stage: 'converted' });
    expect(moveTo('fee_discussion', lead({ status: 'not_picked_up' }))).toEqual({ status: 'interested', stage: 'fee_discussion' });
    expect(moveTo('call_back', lead({ status: 'not_picked_up' }))).toEqual({ status: 'follow_up', stage: 'call_back' });
    expect(moveTo('call_back', lead({}))).toEqual({ status: 'interested', stage: 'call_back' });
    expect(moveTo('none', lead({ status: 'admission_done' }))).toBeNull();
    for (const id of Object.keys(STAGES)) expect(STAGES[id].on).toContain(moveTo(id, lead({}))!.status);
  });
  it('describes history in plain words', () => {
    expect(describeActivity({ action: 'stage_changed', details: { from: 'processing', to: 'converted' } })).toBe('Stage: Processing to Converted');
    expect(describeActivity({ action: 'admission_recorded', details: { to: 'Asha' } })).toBe('Admission taken by Asha');
  });
});

describe('search', () => {
  const l = { name: 'Sample Student', course: 'MBA', university: null, location: null, email: null, phone: '9876543210', phone2: '+91 90000 00001' };
  it('finds a number however it is written', () => {
    for (const q of ['9876543210', '+91 98765 43210', '919876543210', '91 98765 43210', '09876543210', '+91-98765-43210', '\u202a+91 98765 43210\u202c', '98765', '+91 987', '9198765', '9000000001', '+91 90000 00001'])
      expect(matchesSearch(l, q), q).toBe(true);
  });
  it('does not find a different number', () => {
    for (const q of ['9876543211', '+91 98765 43211', '9188888888']) expect(matchesSearch(l, q), q).toBe(false);
  });
  it('finds a number from another country', () => {
    const uae = { ...l, phone: '+971501234567', phone2: null };
    for (const q of ['+971501234567', '+971 50 123 4567', '00971501234567', '971501234567', '0501234567', '501234567', '+971 50', '97150']) expect(matchesSearch(uae, q), q).toBe(true);
    for (const q of ['+971501234568', '+966501234567']) expect(matchesSearch(uae, q), q).toBe(false);
  });
  it('still finds names and courses', () => {
    expect(matchesSearch(l, 'sample')).toBe(true);
    expect(matchesSearch(l, 'mba')).toBe(true);
    expect(matchesSearch(l, 'bca')).toBe(false);
    expect(matchesSearch(l, ' ')).toBe(true);
  });
});
