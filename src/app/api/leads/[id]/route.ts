import { NextResponse } from 'next/server';
import { requireRole, toErrorResponse, type AccountContext } from '@/lib/auth/account';
import { canRestoreLead, canTrashLead } from '@/lib/leads/permissions';

type Params = { params: Promise<{ id: string }> };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const fail = (status: number, error: string) => NextResponse.json({ error }, { status });
const NOT_YOURS = 'You can move only leads you added to Trash.';

// Read as the signed-in person, so a lead they may not see comes back as nothing.
const find = ({ supabase, accountId }: AccountContext, id: string) =>
  supabase.from('leads').select('id,created_by,assigned_to,deleted_at,disabled').eq('id', id).eq('account_id', accountId).maybeSingle();

/** { action: 'trash' | 'restore' } */
export async function PATCH(request: Request, { params }: Params) {
  try {
    const ctx = await requireRole('agent');
    const { id } = await params;
    const action = ((await request.json().catch(() => null)) as { action?: unknown } | null)?.action;
    if (!UUID.test(id) || (action !== 'trash' && action !== 'restore')) return fail(400, 'Unknown request.');
    if (action === 'restore' && !canRestoreLead(ctx.role)) return fail(403, 'Only an admin can restore a lead.');

    const { data: lead, error: readError } = await find(ctx, id);
    if (readError) return fail(500, 'Could not open this lead. Try again.');
    if (!lead) return canRestoreLead(ctx.role) ? fail(404, 'Lead not found.') : fail(403, NOT_YOURS);

    if (action === 'restore') {
      const { data, error } = await ctx.supabase.from('leads').update({ deleted_at: null }).eq('id', id).select('id');
      if (error) return fail(error.code === '42501' ? 403 : 400, error.message);
      return data?.length ? NextResponse.json({ ok: true }) : fail(403, 'Only an admin can restore a lead.');
    }
    if (lead.deleted_at) return fail(409, 'This lead is already in Trash.');
    if (!canTrashLead(ctx.role, ctx.userId, lead)) return fail(403, NOT_YOURS);
    const { error } = await ctx.supabase.rpc('trash_lead', { p_lead: id });
    if (error) return error.code === '42501' ? fail(403, NOT_YOURS) : fail(400, error.message);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return toErrorResponse(err);
  }
}

/** Permanent delete: owner and admins only, and only for a lead already in Trash. */
export async function DELETE(_request: Request, { params }: Params) {
  try {
    const ctx = await requireRole('admin');
    const { id } = await params;
    if (!UUID.test(id)) return fail(400, 'Unknown request.');
    const { data: lead, error: readError } = await find(ctx, id);
    if (readError) return fail(500, 'Could not open this lead. Try again.');
    if (!lead) return fail(404, 'Lead not found.');
    if (!lead.deleted_at) return fail(409, 'Move this lead to Trash first.');
    const { data, error } = await ctx.supabase.from('leads').delete().eq('id', id).select('id');
    if (error) return fail(error.code === '42501' ? 403 : 400, error.message);
    return data?.length ? NextResponse.json({ ok: true }) : fail(403, 'Only an admin can delete a lead permanently.');
  } catch (err) {
    return toErrorResponse(err);
  }
}
