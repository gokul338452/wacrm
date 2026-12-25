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
  note: string | null;
  wants_loan: boolean;
  disabled: boolean;
  deleted_at: string | null;
  created_at: string;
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

/** Follow-up time suggested by a stage: 10 AM some days later, or 6 PM today for "Busy". */
export function followupForStage(stage: string, now = new Date()): string | null {
  const s = STAGES[stage];
  if (!s || (!s.days && !s.soon)) return null;
  const d = new Date(now);
  if (s.soon && now.getHours() < 18) d.setHours(18, 0, 0, 0);
  else {
    d.setDate(d.getDate() + (s.days ?? 1));
    d.setHours(10, 0, 0, 0);
  }
  return d.toISOString();
}

const OPEN: LeadStatus[] = ['interested', 'follow_up', 'not_picked_up'];
export type Due = 'overdue' | 'today' | 'upcoming' | 'none';
export function dueOf(l: Pick<Lead, 'status' | 'next_followup' | 'disabled'>, now = new Date()): Due | null {
  if (!OPEN.includes(l.status) || l.disabled) return null;
  if (!l.next_followup) return 'none';
  const t = new Date(l.next_followup).getTime();
  const start = new Date(now).setHours(0, 0, 0, 0);
  const end = new Date(now).setHours(24, 0, 0, 0);
  return t < start ? 'overdue' : t < end ? 'today' : 'upcoming';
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
export const formatDate = (iso: string | null, time = false) =>
  iso
    ? new Date(iso).toLocaleString('en-IN', {
        day: 'numeric', month: 'short', year: 'numeric',
        ...(time ? { hour: 'numeric', minute: '2-digit' } : {}),
      })
    : '';
export function toLocalInput(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}
