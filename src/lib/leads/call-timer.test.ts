import { describe, expect, it } from 'vitest';
import { moveCall } from './call-timer';

const call = { lead: 'a', tapped: 1_000 };
describe('moveCall', () => {
  it('measures from leaving the CRM to coming back', () => {
    const left = moveCall(call, true, 3_000).call!;
    expect(left.left).toBe(3_000);
    expect(moveCall(left, true, 9_000).call).toEqual(left);
    expect(moveCall(left, false, 203_000)).toEqual({ call: null, seconds: 200 });
  });
  it('keeps waiting while the dialer has not opened, then gives up', () => {
    expect(moveCall(call, false, 5_000).call).toEqual(call);
    expect(moveCall(call, false, 90_000).call).toBeNull();
    expect(moveCall(call, true, 90_000).call).toBeNull();
  });
});
