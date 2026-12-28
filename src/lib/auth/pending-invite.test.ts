import { describe, expect, it } from 'vitest';
import { pendingInvitePath } from './pending-invite';

const token = 'abcdefghijklmnopqrstuvwxyz0123456789_-ABCDE';

describe('pendingInvitePath', () => {
  it('sends someone who has not accepted yet to their invitation', () => {
    expect(pendingInvitePath({ invite_token: token }, 'owner')).toBe(`/join/${token}`);
  });
  it('leaves staff who joined, and the business owner, alone', () => {
    for (const role of ['admin', 'agent', 'viewer', null, undefined]) expect(pendingInvitePath({ invite_token: token }, role)).toBeNull();
    for (const meta of [null, undefined, {}, { invite_token: null }]) expect(pendingInvitePath(meta, 'owner')).toBeNull();
  });
  it('ignores a token that is not one', () => {
    for (const bad of ['', '../settings', 'a/b', 5, `${token}?x=1`]) expect(pendingInvitePath({ invite_token: bad }, 'owner')).toBeNull();
  });
});
