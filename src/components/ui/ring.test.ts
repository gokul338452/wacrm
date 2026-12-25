import { describe, expect, it } from 'vitest';
import { percent } from './ring';

describe('percent', () => {
  it('never rounds a real share to nothing or to everything', () => {
    expect(percent(0, 206)).toBe('0%');
    expect(percent(1, 206)).toBe('<1%');
    expect(percent(103, 206)).toBe('50%');
    expect(percent(205, 206)).toBe('99%');
    expect(percent(206, 206)).toBe('100%');
    expect(percent(3, 0)).toBe('0%');
  });
});
