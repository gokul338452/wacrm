import { BROCHURE_CATALOG } from '@/lib/drafts/brochure-catalog';
import { CONVERTED_AUDIENCE_TEXT, NON_RESPONDING_AUDIENCE_TEXT, PENDING_AUDIENCE_TEXT } from '@/lib/drafts/quickenrol-drafts';
import type { Lead } from './leads';

/** Broadcast audiences, worked out from the leads on screen. Read only: nothing here saves or sends. */
export type SegmentId = 'converted' | 'pending' | 'non_responding';
export const SEGMENTS: { id: SegmentId; label: string; about: string }[] = [
  { id: 'converted', label: 'Converted students', about: 'Admission Done, by university' },
  { id: 'pending', label: 'Pending admission', about: 'Interested and Follow Up' },
  { id: 'non_responding', label: 'Non-responding', about: 'Not Picked Up, without wrong numbers' },
];

export type University = keyof typeof BROCHURE_CATALOG;
/** The 7 universities we offer online. */
export const UNIVERSITIES = Object.keys(BROCHURE_CATALOG) as University[];
export const UNKNOWN = 'Unknown university';

const PATTERNS: Record<University, RegExp> = {
  'Shoolini University': /\bshoolini\b/i,
  'GLA University': /\bgla\b/i,
  'Manipal Jaipur': /\bmuj\b|\bmanipal\b[^\n.]{0,20}\bjaipur\b|\bjaipur\b[^\n.]{0,20}\bmanipal\b/i,
  'Sikkim Manipal': /\bsmu\b|\bmanipal\b[^\n.]{0,20}\bsikkim\b|\bsikkim\b[^\n.]{0,20}\bmanipal\b/i,
  LPU: /\blpu\b|\blovely professional\b/i,
  Amrita: /\bamrita\b(?! (?:hospital|institute of medical))/i,
  'Amity University': /\bamity\b/i,
};
const ANY_MANIPAL = /\bmanipal\b|\bmahe\b/i;

/** The one university a text names. Null when it names none, several, or Manipal without saying which. */
function namedIn(text: string): University | null {
  const found = UNIVERSITIES.filter((u) => PATTERNS[u].test(text));
  if (found.length !== 1) return null;
  const isManipal = found[0] === 'Manipal Jaipur' || found[0] === 'Sikkim Manipal';
  return ANY_MANIPAL.test(text) && !isManipal ? null : found[0];
}

/**
 * The University field decides. Course and note are read only when that field is
 * blank or says just "Manipal". Anything unclear is null, never a guess.
 */
export function universityOf(l: Pick<Lead, 'university' | 'course' | 'note'>): University | null {
  const field = l.university?.trim() ?? '';
  const fromField = namedIn(field);
  if (fromField) return fromField;
  const blank = !/\p{L}/u.test(field);
  const onlyManipal = /^\W*manipal(\s+university)?\W*$/i.test(field);
  return blank || onlyManipal ? namedIn([field, l.course, l.note].filter(Boolean).join('\n')) : null;
}

/** A lead is in one audience at most, so the audiences never overlap. */
export function segmentOf(l: Pick<Lead, 'status' | 'stage' | 'disabled' | 'deleted_at'>): SegmentId | null {
  if (l.disabled || l.deleted_at) return null;
  if (l.status === 'admission_done' || l.stage === 'converted') return 'converted';
  if (l.status === 'interested' || l.status === 'follow_up') return 'pending';
  if (l.status === 'not_picked_up' && l.stage !== 'wrong_number') return 'non_responding';
  return null;
}

export interface Member { lead: Lead; university: University | null }
export function audiencesFrom(leads: Lead[]): Record<SegmentId, Member[]> {
  const out: Record<SegmentId, Member[]> = { converted: [], pending: [], non_responding: [] };
  for (const lead of leads) {
    const id = segmentOf(lead);
    if (id) out[id].push({ lead, university: universityOf(lead) });
  }
  return out;
}

/** All 7 universities, then Unknown, so the counts add up to the members. */
export function byUniversity(members: Member[]): { university: University | null; count: number }[] {
  return [...UNIVERSITIES, null].map((university) => ({ university, count: members.filter((m) => m.university === university).length }));
}

export function searchMembers(members: Member[], query: string): Member[] {
  const q = query.trim().toLowerCase();
  if (!q) return members;
  return members.filter(({ lead: l, university }) => [l.name, l.phone, l.phone2, l.course, university ?? UNKNOWN].some((v) => v?.toLowerCase().includes(q)));
}

/** Wording to review. Converted needs one known university, so its update never names a wrong one. */
export function audienceDraft(segment: SegmentId, university: University | null): string | null {
  if (segment === 'pending') return PENDING_AUDIENCE_TEXT;
  if (segment === 'non_responding') return NON_RESPONDING_AUDIENCE_TEXT;
  return university && CONVERTED_AUDIENCE_TEXT.replace('{university}', university);
}
