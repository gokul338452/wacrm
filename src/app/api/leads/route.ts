import { NextResponse } from 'next/server';
import { requireRole, toErrorResponse } from '@/lib/auth/account';
import { cleanPhone } from '@/lib/leads/leads';
import { canAssignLeads } from '@/lib/leads/permissions';

const fail = (status: number, error: string) => NextResponse.json({ error }, { status });

/** Adds a lead. The creator is always the signed-in person; staff can add only for themselves. */
export async function POST(request: Request) {
  try {
    const { supabase, userId, accountId, role } = await requireRole('agent');
    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body || typeof body !== 'object') return fail(400, 'The lead details could not be read.');
    const v = (k: string) => (typeof body[k] === 'string' ? (body[k] as string).trim() : '');

    if (!v('name')) return fail(400, 'Name is required.');
    const phone = cleanPhone(v('phone'));
    if (!phone) return fail(400, 'Enter a valid 10-digit mobile number.');
    const admin = canAssignLeads(role);
    if (!admin && v('assigned_to') && v('assigned_to') !== userId) return fail(403, 'You can add leads only for yourself.');

    const { data, error } = await supabase.from('leads').insert({
      account_id: accountId, name: v('name'), phone, email: v('email') || null,
      course: v('course') || null, university: v('university') || null, location: v('location') || null,
      source_id: v('source_id') || null, created_by: userId,
      assigned_to: admin ? v('assigned_to') || null : userId,
    }).select('id').single();
    if (error) {
      if (error.code === '23505') return fail(409, 'This number is already in the CRM, so it was not added again.');
      if (error.code === '42501') return fail(403, 'You are not allowed to add this lead.');
      return fail(400, error.message);
    }
    return NextResponse.json({ id: data.id }, { status: 201 });
  } catch (err) {
    return toErrorResponse(err);
  }
}
