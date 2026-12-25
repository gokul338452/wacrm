import { beforeEach, describe, expect, it, vi } from 'vitest';

let role = 'admin';
const loadOverview = vi.fn();
const loadActivity = vi.fn();
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: { id: 'u' } }, error: null }) },
    from: (t: string) => {
      const q: Record<string, unknown> = {};
      q.select = q.eq = () => q;
      q.maybeSingle = async () => ({ data: t === 'profiles' ? { account_id: 'a', account_role: role } : { id: 'a', name: 'Sample' }, error: null });
      return q;
    },
  }),
}));
vi.mock('@/lib/dashboard/overview', async (real) => ({ ...(await real<object>()), loadOverview: (...a: unknown[]) => loadOverview(...a) }));
vi.mock('@/lib/dashboard/queries', () => ({ loadActivity: (...a: unknown[]) => loadActivity(...a) }));
import { GET } from './route';

const get = () => GET(new Request('http://localhost/api/dashboard/whatsapp?days=30&tz=Asia/Kolkata&activity=1'));
beforeEach(() => { loadOverview.mockResolvedValue({ days: 30 }); loadActivity.mockResolvedValue([]); });

describe('GET /api/dashboard/whatsapp', () => {
  it('gives the owner and admins the WhatsApp figures', async () => {
    for (role of ['owner', 'admin']) {
      const res = await get();
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({ overview: { days: 30 }, activity: [] });
    }
    expect(loadOverview).toHaveBeenCalledWith(expect.anything(), 30, 'Asia/Kolkata');
  });
  it('turns away staff, viewers and unknown roles before reading anything', async () => {
    for (role of ['agent', 'viewer', 'staff']) expect((await get()).status).toBe(403);
    expect(loadOverview).not.toHaveBeenCalled();
    expect(loadActivity).not.toHaveBeenCalled();
  });
});
