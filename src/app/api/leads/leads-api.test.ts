import { beforeEach, describe, expect, it, vi } from 'vitest';

type Row = Record<string, unknown>;
const ID = '00000000-0000-4000-8000-000000000001';
const db = { user: 'staff-1', role: 'agent' as string, lead: null as Row | null, dbError: null as { code: string; message: string } | null, calls: [] as [string, unknown][] };

vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: db.user ? { id: db.user } : null }, error: null }) },
    rpc: async (name: string, args: unknown) => { db.calls.push([name, args]); return { error: db.dbError }; },
    from: (table: string) => {
      let op = 'select';
      const answer = () => {
        if (table === 'profiles') return { data: { account_id: 'acct', account_role: db.role }, error: null };
        if (table === 'accounts') return { data: { id: 'acct', name: 'Sample' }, error: null };
        if (op === 'select') return { data: db.lead, error: null };
        return db.dbError ? { data: null, error: db.dbError } : { data: op === 'insert' ? { id: ID } : [{ id: ID }], error: null };
      };
      const q: Record<string, unknown> = {};
      for (const k of ['select', 'eq']) q[k] = () => q;
      for (const k of ['insert', 'update', 'delete']) q[k] = (v: unknown) => { op = k; db.calls.push([k, v]); return q; };
      q.maybeSingle = q.single = async () => answer();
      q.then = (done: (v: unknown) => unknown) => Promise.resolve(answer()).then(done);
      return q;
    },
  }),
}));

import { POST } from './route';
import { DELETE, PATCH } from './[id]/route';

const req = (method: string, body?: unknown) => new Request('http://localhost/api/leads', { method, body: body ? JSON.stringify(body) : undefined });
const params = { params: Promise.resolve({ id: ID }) };
const add = (extra: Row = {}) => POST(req('POST', { name: 'Sample Student', phone: '9000000001', ...extra }));
const as = (role: string, user = 'staff-1') => Object.assign(db, { role, user });
const lead = (p: Row = {}) => { db.lead = { id: ID, created_by: 'staff-1', assigned_to: 'staff-1', deleted_at: null, disabled: false, ...p }; };
const writes = () => db.calls.map(([op]) => op);

beforeEach(() => { Object.assign(db, { user: 'staff-1', role: 'agent', lead: null, dbError: null, calls: [] }); });

describe('POST /api/leads', () => {
  it('saves a staff lead as added by and assigned to them', async () => {
    expect((await add()).status).toBe(201);
    expect(db.calls[0][1]).toMatchObject({ created_by: 'staff-1', assigned_to: 'staff-1', account_id: 'acct' });
  });
  it('ignores a made-up creator or account from staff', async () => {
    expect((await add({ created_by: 'admin-1', account_id: 'other' })).status).toBe(201);
    expect(db.calls[0][1]).toMatchObject({ created_by: 'staff-1', account_id: 'acct' });
  });
  it('refuses staff assigning a lead to someone else', async () => {
    expect((await add({ assigned_to: 'staff-2' })).status).toBe(403);
    expect(writes()).toEqual([]);
  });
  it('lets an admin assign to anyone, still recorded as the creator', async () => {
    as('admin', 'admin-1');
    expect((await add({ assigned_to: 'staff-2', created_by: 'staff-2' })).status).toBe(201);
    expect(db.calls[0][1]).toMatchObject({ created_by: 'admin-1', assigned_to: 'staff-2' });
  });
  it('refuses viewers, unknown roles and signed-out visitors', async () => {
    for (const r of ['viewer', 'staff']) { as(r); expect((await add()).status).toBe(403); }
    as('agent', '');
    expect((await add()).status).toBe(401);
    expect(writes()).toEqual([]);
  });
  it('needs only a name and phone number', async () => {
    expect((await add()).status).toBe(201);
    expect(db.calls[0][1]).toMatchObject({ name: 'Sample Student', course: null, university: null });
    db.calls = [];
    expect((await add({ name: ' ' })).status).toBe(400);
    expect((await add({ phone: '' })).status).toBe(400);
    expect(writes()).toEqual([]);
  });
  it('saves a number from another country with its code', async () => {
    expect((await add({ phone: '+971 50 123 4567' })).status).toBe(201);
    expect(db.calls[0][1]).toMatchObject({ phone: '+971501234567' });
  });
  it('keeps a course and university when they are given', async () => {
    expect((await add({ course: 'BA', university: 'Sample University' })).status).toBe(201);
    expect(db.calls[0][1]).toMatchObject({ course: 'BA', university: 'Sample University' });
  });
  it('checks the phone number and explains a duplicate', async () => {
    expect((await add({ phone: '123' })).status).toBe(400);
    db.dbError = { code: '23505', message: 'dup' };
    expect((await add()).status).toBe(409);
  });
});

describe('PATCH /api/leads/[id]', () => {
  it('lets staff trash a lead they added', async () => {
    lead();
    expect((await PATCH(req('PATCH', { action: 'trash' }), params)).status).toBe(200);
    expect(db.calls).toEqual([['trash_lead', { p_lead: ID }]]);
  });
  it.each([['another staff member’s', { created_by: 'staff-2' }], ['an old or public', { created_by: null }], ['an admin-added, assigned', { created_by: 'admin-1' }]])(
    'refuses staff trashing %s lead', async (_n, p) => {
      lead(p);
      expect((await PATCH(req('PATCH', { action: 'trash' }), params)).status).toBe(403);
      expect(writes()).toEqual([]);
    });
  it('refuses a lead staff cannot see', async () => {
    expect((await PATCH(req('PATCH', { action: 'trash' }), params)).status).toBe(403);
  });
  it('passes on a refusal by the database', async () => {
    lead();
    db.dbError = { code: '42501', message: 'no' };
    expect((await PATCH(req('PATCH', { action: 'trash' }), params)).status).toBe(403);
  });
  it('keeps restore for admins', async () => {
    lead({ deleted_at: '2026-12-25' });
    expect((await PATCH(req('PATCH', { action: 'restore' }), params)).status).toBe(403);
    as('admin', 'admin-1');
    expect((await PATCH(req('PATCH', { action: 'restore' }), params)).status).toBe(200);
    expect(db.calls).toEqual([['update', { deleted_at: null }]]);
  });
  it('lets the owner and admins trash any lead', async () => {
    for (const r of ['owner', 'admin']) for (const created_by of ['staff-2', null]) {
      as(r, 'boss'); lead({ created_by, assigned_to: 'staff-2' });
      expect((await PATCH(req('PATCH', { action: 'trash' }), params)).status).toBe(200);
    }
  });
  it('refuses viewers', async () => {
    as('viewer'); lead();
    expect((await PATCH(req('PATCH', { action: 'trash' }), params)).status).toBe(403);
  });
});

describe('DELETE /api/leads/[id]', () => {
  it('refuses staff, viewers and unknown roles, even for their own lead', async () => {
    lead({ deleted_at: '2026-12-25' });
    for (const r of ['agent', 'viewer', 'staff']) { as(r); expect((await DELETE(req('DELETE'), params)).status).toBe(403); }
    expect(writes()).toEqual([]);
  });
  it('lets the owner and admins delete a lead that is in Trash', async () => {
    lead({ deleted_at: '2026-12-25' });
    for (const r of ['owner', 'admin']) { as(r); expect((await DELETE(req('DELETE'), params)).status).toBe(200); }
    expect(writes()).toEqual(['delete', 'delete']);
  });
  it('asks for Trash first', async () => {
    as('admin'); lead();
    expect((await DELETE(req('DELETE'), params)).status).toBe(409);
    expect(writes()).toEqual([]);
  });
});
