import { describe, expect, it } from 'vitest';
import { UNIVERSITIES, audienceDraft, audiencesFrom, byUniversity, searchMembers, segmentOf, universityOf } from './audiences';
import type { Lead, LeadStatus } from './leads';

const lead = (patch: Partial<Lead> = {}) => ({ id: 'x', name: null, phone: '9000000000', phone2: null, course: null, university: null, note: null, status: 'interested', stage: null, disabled: false, deleted_at: null, ...patch }) as Lead;
const uni = (university: string | null, note: string | null = null, course: string | null = null) => universityOf({ university, note, course });

describe('university of a lead', () => {
  it('reads the 7 universities from the field', () => {
    expect(UNIVERSITIES).toEqual(['Shoolini University', 'GLA University', 'Manipal Jaipur', 'Sikkim Manipal', 'LPU', 'Amrita', 'Amity University']);
    for (const u of UNIVERSITIES) expect(uni(u)).toBe(u);
    expect(uni('Manipal University Jaipur')).toBe('Manipal Jaipur');
    expect(uni('Sikkim Manipal University')).toBe('Sikkim Manipal');
    expect(uni('Lovely Professional University')).toBe('LPU');
    expect(uni('Amrita Vishwa Vidyapeetham')).toBe('Amrita');
  });

  it('reads an explicit mention in the note or course when the field is blank', () => {
    expect(uni(null, 'details shared lpu')).toBe('LPU');
    expect(uni('.', 'joined MUJ')).toBe('Manipal Jaipur');
    expect(uni('', null, 'MBA SMU')).toBe('Sikkim Manipal');
    expect(uni(null, 'manipal sikkim details')).toBe('Sikkim Manipal');
  });

  it('keeps Manipal alone unknown unless Jaipur or Sikkim is clear', () => {
    for (const t of ['Manipal', 'Manipal University', 'manipal mba', 'MAHE Manipal']) {
      expect(uni(t)).toBeNull();
      expect(uni(null, t)).toBeNull();
    }
    expect(uni('Manipal', 'MUJ online')).toBe('Manipal Jaipur');
    expect(uni(null, 'Manipal Jaipur or Sikkim')).toBeNull();
    expect(uni(null, 'lives in Jaipur')).toBeNull();
    expect(uni('Manipal', 'student lives in Jaipur')).toBeNull();
  });

  it('is unknown for none, several, or another university', () => {
    expect(uni(null)).toBeNull();
    expect(uni(null, 'comparing LPU and Amity')).toBeNull();
    expect(uni(null, 'manipal or lpu')).toBeNull();
    expect(uni('Jain University', 'asked about LPU')).toBeNull();
    expect(uni(null, 'works at Amrita Hospital')).toBeNull();
    expect(uni(null, 'england, helpunit, calamity')).toBeNull();
  });

  it('trusts the field over the note', () => {
    expect(uni('GLA University', 'first asked about LPU')).toBe('GLA University');
  });
});

describe('audiences', () => {
  it('sorts by status', () => {
    const want: Record<LeadStatus, string | null> = { interested: 'pending', follow_up: 'pending', not_picked_up: 'non_responding', admission_done: 'converted', not_interested: null };
    for (const [status, segment] of Object.entries(want)) expect(segmentOf(lead({ status: status as LeadStatus }))).toBe(segment);
    expect(segmentOf(lead({ status: 'follow_up', stage: 'join_later' }))).toBe('pending');
    expect(segmentOf(lead({ status: 'admission_done', stage: 'converted' }))).toBe('converted');
  });

  it('leaves out trashed, disabled and wrong numbers', () => {
    for (const status of ['interested', 'follow_up', 'not_picked_up', 'admission_done'] as LeadStatus[]) {
      expect(segmentOf(lead({ status, disabled: true }))).toBeNull();
      expect(segmentOf(lead({ status, deleted_at: '2026-12-01' }))).toBeNull();
    }
    expect(segmentOf(lead({ status: 'not_picked_up', stage: 'wrong_number' }))).toBeNull();
  });

  it('splits converted students by university, adding up to the total', () => {
    const { converted, pending } = audiencesFrom([
      ...UNIVERSITIES.map((university) => lead({ status: 'admission_done', university })),
      lead({ status: 'admission_done', university: 'GLA University' }),
      lead({ status: 'admission_done', university: 'Manipal' }),
      lead({ university: 'LPU' }),
    ]);
    const split = byUniversity(converted);
    expect(split.map((s) => s.count)).toEqual([1, 2, 1, 1, 1, 1, 1, 1]);
    expect(split.at(-1)!.university).toBeNull();
    expect(split.reduce((n, s) => n + s.count, 0)).toBe(converted.length);
    expect(pending).toHaveLength(1);
  });

  it('searches name, phone, course and university', () => {
    const { pending } = audiencesFrom([lead({ name: 'Anu', university: 'LPU' }), lead({ name: 'Ben', phone: '9111111111', course: 'MCA' })]);
    const names = (q: string) => searchMembers(pending, q).map((m) => m.lead.name);
    expect(names(' anu ')).toEqual(['Anu']);
    expect(names('9111')).toEqual(['Ben']);
    expect(names('mca')).toEqual(['Ben']);
    expect(names('unknown')).toEqual(['Ben']);
    expect(names('')).toEqual(['Anu', 'Ben']);
  });
});

describe('audience drafts', () => {
  it('name only the chosen university', () => {
    for (const u of UNIVERSITIES) {
      const text = audienceDraft('converted', u)!;
      expect(text).toContain(u);
      expect(text).not.toContain('{');
      for (const other of UNIVERSITIES.filter((x) => x !== u)) expect(text).not.toContain(other);
    }
    expect(audienceDraft('converted', null)).toBeNull();
    expect(audienceDraft('pending', null)).toMatch(/offers/);
    expect(audienceDraft('non_responding', null)).toMatch(/call/);
  });
});
