import { hasMinRole, isAccountRole } from '@/lib/auth/roles';

// What each person may do with leads. The screens and the API both ask here,
// and the database holds the same rules (migration 097). An unknown role gets nothing.
type Role = string | null | undefined;
interface OwnedLead { created_by?: string | null; assigned_to?: string | null; deleted_at?: string | null; disabled?: boolean }

const atLeast = (role: Role, min: 'admin' | 'agent') => isAccountRole(role) && hasMinRole(role, min);

export const canAddLead = (role: Role) => atLeast(role, 'agent');
export const canAssignLeads = (role: Role) => atLeast(role, 'admin');
export const canRestoreLead = (role: Role) => atLeast(role, 'admin');
export const canDeleteLeadForever = (role: Role) => atLeast(role, 'admin');
export const canSeeWhatsAppDashboard = (role: Role) => atLeast(role, 'admin');

/** Admins: any lead. Staff: only a lead they added themselves and still hold. */
export function canTrashLead(role: Role, userId: string | null | undefined, lead: OwnedLead): boolean {
  if (lead.deleted_at) return false;
  if (atLeast(role, 'admin')) return true;
  return atLeast(role, 'agent') && !!userId && lead.created_by === userId && lead.assigned_to === userId && !lead.disabled;
}

/** The dashboard greeting: always the name of the person signed in. */
export function greetingFor(fullName: string | null | undefined): string {
  const name = fullName?.trim().replace(/\s+/g, ' ');
  return name ? `Hi, ${name}` : 'Hi';
}
