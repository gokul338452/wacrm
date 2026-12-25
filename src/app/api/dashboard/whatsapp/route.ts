import { NextResponse } from 'next/server';
import { requireRole, toErrorResponse } from '@/lib/auth/account';
import { loadOverview, parseOverviewRange } from '@/lib/dashboard/overview';
import { loadActivity } from '@/lib/dashboard/queries';

/** The WhatsApp area of the dashboard. Owner and admins only; staff get 403. Read only. */
export async function GET(request: Request) {
  try {
    const { supabase } = await requireRole('admin');
    const q = new URL(request.url).searchParams;
    const [overview, activity] = await Promise.all([
      loadOverview(supabase, parseOverviewRange(q.get('days')), q.get('tz')?.slice(0, 64) || 'Asia/Kolkata'),
      q.get('activity') === '1' ? loadActivity(supabase, 50) : null,
    ]);
    return NextResponse.json({ overview, activity }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (err) {
    return toErrorResponse(err);
  }
}
