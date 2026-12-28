import { addDays, formatDate, istDay, istMoment, istTime } from '@/lib/ist';
import { FORM_LABEL, isFormKind } from './forms';

export { formatDate };

export type LeadStatus = 'interested' | 'follow_up' | 'not_picked_up' | 'admission_done' | 'not_interested';

export interface Lead {
  id: string;
  account_id: string;
  name: string | null;
  phone: string;
  phone2: string | null;
  email: string | null;
  course: string | null;
  university: string | null;
  location: string | null;
  source_id: string | null;
  status: LeadStatus;
  stage: string | null;
  lost_reason_id: string | null;
  assigned_to: string | null;
  old_assignee: string | null;
  assigned_at: string | null;
  next_followup: string | null;
  last_followup_at: string | null;
  /** Last call, WhatsApp, note, status, stage or follow-up date change by a person. */
  handled_at?: string | null;
  note: string | null;
  wants_loan: boolean;
  disabled: boolean;
  deleted_at: string | null;
  created_at: string;
  /** Who added it. Empty for older leads and public enquiries. */
  created_by: string | null;
  admission_by: string | null;
  admission_by_name: string | null;
  admission_at: string | null;
  /** Only ever sent. Lets an admin's save through where the database still has the old daily limit. */
  followup_override?: boolean;
}

export const STATUSES: { id: LeadStatus; label: string; dot: string }[] = [
  { id: 'interested', label: 'Interested', dot: 'bg-blue-500' },
  { id: 'follow_up', label: 'Follow Up', dot: 'bg-amber-500' },
  { id: 'not_picked_up', label: 'Not Picked Up', dot: 'bg-orange-500' },
  { id: 'admission_done', label: 'Admission Done', dot: 'bg-emerald-500' },
  { id: 'not_interested', label: 'Not Interested', dot: 'bg-zinc-400' },
];
export const statusOf = (id: LeadStatus) => STATUSES.find((s) => s.id === id)!;

interface Stage { label: string; on: LeadStatus[]; days?: number; soon?: boolean }
/** The same lists are checked by the database (leads_rules). */
export const STAGES: Record<string, Stage> = {
  call_back: { label: 'Call Back', on: ['interested', 'follow_up'] },
  details_sent: { label: 'Details Sent', days: 2, on: ['interested', 'follow_up'] },
  fee_discussion: { label: 'Fee Discussion', days: 2, on: ['interested'] },
  loan_needed: { label: 'Loan Needed', days: 2, on: ['interested'] },
  documents_pending: { label: 'Documents Pending', days: 2, on: ['interested'] },
  ready_to_join: { label: 'Ready to Join', days: 1, on: ['interested'] },
  processing: { label: 'Processing', days: 2, on: ['interested'] },
  converted: { label: 'Converted', on: ['admission_done'] },
  deciding: { label: 'Deciding', days: 3, on: ['follow_up'] },
  comparing: { label: 'Comparing Universities', days: 3, on: ['follow_up'] },
  waiting_result: { label: 'Waiting for Result', days: 7, on: ['follow_up'] },
  join_later: { label: 'Join Later', days: 30, on: ['follow_up'] },
  no_answer: { label: 'No Answer', days: 1, on: ['not_picked_up'] },
  busy: { label: 'Busy', soon: true, on: ['not_picked_up'] },
  switched_off: { label: 'Switched Off', days: 1, on: ['not_picked_up'] },
  message_sent: { label: 'Message Sent', days: 2, on: ['not_picked_up'] },
  wrong_number: { label: 'Wrong Number', on: ['not_picked_up'] },
};
export const stagesFor = (status: LeadStatus) =>
  Object.entries(STAGES)
    .filter(([, s]) => s.on.includes(status))
    .map(([id, s]) => ({ id, label: s.on.length > 1 ? `${s.label} (common)` : s.label }));

const OPEN: LeadStatus[] = ['interested', 'follow_up', 'not_picked_up'];
export const isOpen = (l: Pick<Lead, 'status'>) => OPEN.includes(l.status);

export type DayCounts = Record<string, number>;
/** Open follow-ups one person has on each India day. Unassigned leads share one list. */
export function dayCounts(leads: Lead[], assignee: string | null, exceptId?: string): DayCounts {
  const n: DayCounts = {};
  for (const l of leads) {
    if (l.id === exceptId || (l.assigned_to ?? null) !== (assignee || null) || !l.next_followup || !isOpen(l) || l.disabled || l.deleted_at) continue;
    const day = istDay(l.next_followup);
    n[day] = (n[day] ?? 0) + 1;
  }
  return n;
}

/** Follow-up suggested by a stage: 10 AM some days later, or 6 PM today for "Busy". */
export function followupForStage(stage: string, now = new Date()): string | null {
  const s = STAGES[stage];
  if (!s || (!s.days && !s.soon)) return null;
  const today = istDay(now);
  if (s.soon && istTime(now) < '18:00') return istMoment(today, '18:00');
  return istMoment(addDays(today, s.days ?? 1), '10:00');
}

/** A note that starts with these words makes a lead urgent from the start of its follow-up day. */
export const URGENT_MARK = 'URGENT FOLLOW-UP';
/** Urgent from the follow-up time. Overdue if nobody has called this many minutes later. */
export const URGENT_MINUTES = 60;
export type Due = 'overdue' | 'urgent' | 'today' | 'upcoming' | 'called' | 'none';
/** Where an open lead stands against the live time. `called` was followed up after its time and needs a new date. */
export function dueOf(l: Pick<Lead, 'status' | 'next_followup' | 'disabled' | 'deleted_at' | 'last_followup_at' | 'note'>, now = new Date()): Due | null {
  if (!isOpen(l) || l.disabled || l.deleted_at) return null;
  if (!l.next_followup) return 'none';
  const at = Date.parse(l.next_followup);
  const late = now.getTime() - at;
  if (late >= 0) {
    if (l.last_followup_at && Date.parse(l.last_followup_at) >= at) return 'called';
    return late >= URGENT_MINUTES * 60_000 ? 'overdue' : 'urgent';
  }
  if (istDay(at) !== istDay(now)) return 'upcoming';
  return l.note?.trimStart().toUpperCase().startsWith(URGENT_MARK) ? 'urgent' : 'today';
}

export const LATEST_DAYS = 7;
/** New: added in the last seven India days, today included, and nobody has called, written or changed its date yet. */
export const isLatest = (l: Pick<Lead, 'status' | 'disabled' | 'deleted_at' | 'created_at' | 'handled_at'>, now = new Date()): boolean =>
  isOpen(l) && !l.disabled && !l.deleted_at && !l.handled_at && istDay(l.created_at) > addDays(istDay(now), -LATEST_DAYS);
/** Added between two India days, both included. An empty end is open. */
export const addedBetween = (l: Pick<Lead, 'created_at'>, from: string, to: string): boolean => {
  const day = istDay(l.created_at);
  return (!from || day >= from) && (!to || day <= to);
};

/** Today's follow-ups. Done is a lead followed up today that is no longer waiting, so none counts twice. */
export function followupProgress(leads: Lead[], now = new Date()): { overdue: number; urgent: number; today: number; done: number } {
  const n = { overdue: 0, urgent: 0, today: 0, done: 0 };
  for (const l of leads) {
    if (l.deleted_at) continue;
    const due = dueOf(l, now);
    if (due === 'overdue' || due === 'urgent' || due === 'today') n[due]++;
    else if (l.last_followup_at && istDay(l.last_followup_at) === istDay(now)) n.done++;
  }
  return n;
}

/** An admission counts as Converted even if it was recorded before that stage existed. */
export const stageOf = (l: Pick<Lead, 'status' | 'stage'>) => l.stage ?? (l.status === 'admission_done' ? 'converted' : null);

const MAIN_STAGES = ['call_back', 'details_sent', 'fee_discussion', 'loan_needed', 'documents_pending', 'ready_to_join', 'processing', 'converted'];
export interface BoardColumn { id: string; label: string; leads: Lead[] }
/** Every lead sits in exactly one column, so the columns add up to the total. */
export function boardColumns(leads: Lead[]): BoardColumn[] {
  const by: Record<string, Lead[]> = {};
  for (const l of leads) (by[l.status === 'not_interested' ? 'not_interested' : stageOf(l) ?? 'none'] ??= []).push(l);
  const extra = Object.keys(STAGES).filter((s) => !MAIN_STAGES.includes(s) && by[s]);
  return ['none', ...extra, ...MAIN_STAGES, 'not_interested'].map((id) => ({
    id, label: id === 'none' ? 'No stage yet' : id === 'not_interested' ? 'Not Interested' : STAGES[id].label, leads: by[id] ?? [],
  }));
}
/** What to save when a lead moves to a column, or null if it cannot go there. */
export function moveTo(column: string, lead: Pick<Lead, 'status' | 'stage'>): Pick<Lead, 'status' | 'stage'> | null {
  if (column === 'not_interested') return { status: 'not_interested', stage: null };
  if (column === 'none') return isOpen(lead) ? { status: lead.status, stage: null } : null;
  const on = STAGES[column]?.on;
  if (!on) return null;
  const status = on.includes(lead.status) ? lead.status : on.length > 1 && lead.status !== 'admission_done' ? 'follow_up' : on[0];
  return { status, stage: column };
}

export interface LeadActivity {
  id: string; lead_id: string; action: string; actor_name: string | null; created_at: string;
  details: { from?: string; to?: string; text?: string; count?: number; kind?: string; seconds?: number };
}
const formLabel = (kind?: string) => (kind && isFormKind(kind) ? FORM_LABEL[kind] : 'Student form');
const label = (v?: string) => (v ? STATUSES.find((s) => s.id === v)?.label ?? STAGES[v]?.label ?? v : '');
/** 200 as "3 min 20 sec". */
export const formatLength = (s: number): string => (s < 60 ? `${s} sec` : `${Math.floor(s / 60)} min${s % 60 ? ` ${s % 60} sec` : ''}`);
export function describeActivity(a: Pick<LeadActivity, 'action' | 'details'>): string {
  const { from, to, text, count, kind, seconds } = a.details ?? {};
  switch (a.action) {
    case 'lead_created': return 'Lead created';
    case 'status_changed': return `Status: ${from ? `${label(from)} to ` : ''}${label(to)}`;
    case 'stage_changed': return `Stage: ${from ? `${label(from)} to ` : ''}${label(to)}`;
    case 'admission_recorded': return `Admission taken by ${to}`;
    case 'note_updated': return text ? `Note: ${text}` : 'Note updated';
    case 'followup_set': return `Follow-up set for ${formatDate(to, true)}`;
    case 'followup_cleared': return 'Follow-up date removed';
    case 'followup_limit_override': return `Daily limit passed by an admin (${count} on ${formatDate(to)})`;
    case 'lead_assigned': return to ? `Assigned to ${to}` : 'Assigned';
    case 'lead_unassigned': return 'Unassigned';
    case 'call_opened': return `Call started${seconds ? `, back in the CRM after ${formatLength(seconds)}` : ''}`;
    case 'whatsapp_opened': return 'WhatsApp opened';
    case 'link_generated': return `${formLabel(kind)} link generated`;
    case 'link_revoked': return `${formLabel(kind)} link cancelled`;
    case 'form_submitted': return `${formLabel(kind)} form received`;
    case 'details_updated': return 'Details updated';
    case 'lead_disabled': return 'Lead disabled';
    case 'lead_enabled': return 'Lead enabled';
    case 'lead_moved_to_trash': return 'Moved to Trash';
    case 'lead_restored': return 'Restored from Trash';
    default: { const s = a.action.replace(/_/g, ' '); return s.charAt(0).toUpperCase() + s.slice(1); }
  }
}

/** A 10-digit Indian mobile number, or null. Accepts +91 and a leading 0. */
export function cleanPhone(raw: string): string | null {
  let d = raw.replace(/\D/g, '');
  if (d.length === 12 && d.startsWith('91')) d = d.slice(2);
  else if (d.length === 11 && d.startsWith('0')) d = d.slice(1);
  return /^[6-9]\d{9}$/.test(d) ? d : null;
}
export function dialNumber(phone: string): string {
  const d = phone.replace(/\D/g, '');
  return d.length === 10 ? `91${d}` : d;
}

/** The digits to look for in a typed or pasted number: +91, a leading 0, spaces and dashes do not count. */
function phoneQueries(raw: string): string[] | null {
  if (!/\d/.test(raw) || /\p{L}/u.test(raw)) return null;
  const d = raw.replace(/\D/g, '');
  if (d.length > 10) return [d.slice(-10)];
  if (raw.replace(/[^\d+]/g, '').startsWith('+91')) return [d.slice(2)];
  if (d.startsWith('0')) return [d.slice(1)];
  // "91 98765" may be a country code or the start of a number, so try both until ten digits are there.
  return d.startsWith('91') && d.length > 2 && d.length < 10 ? [d, d.slice(2)] : [d];
}
/** Search by name, course, university, location, email, or either phone number however it is written. */
export function matchesSearch(l: Pick<Lead, 'name' | 'course' | 'university' | 'location' | 'email' | 'phone' | 'phone2'>, query: string): boolean {
  const t = query.trim().toLowerCase();
  if (!t) return true;
  if ([l.name, l.course, l.university, l.location, l.email].some((x) => x?.toLowerCase().includes(t))) return true;
  const wanted = phoneQueries(t);
  return !!wanted && [l.phone, l.phone2].some((p) => { const d = (p ?? '').replace(/\D/g, ''); return !!d && wanted.some((w) => (d.length > 10 ? d.slice(-10) : d).includes(w)); });
}
