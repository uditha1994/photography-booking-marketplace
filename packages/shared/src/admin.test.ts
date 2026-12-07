import { describe, expect, it } from 'vitest';
import { rate, weekStart } from './admin.js';

describe('metrics helpers', () => {
  it('gives a rate in basis points, or null over nothing', () => {
    expect(rate(3, 4)).toEqual({ part: 3, whole: 4, rateBps: 7500 });
    expect(rate(0, 0).rateBps).toBeNull();
  });

  it('finds the Monday of a week', () => {
    expect(weekStart('2026-12-04')).toBe('2026-11-30');
    expect(weekStart('2026-11-30')).toBe('2026-11-30');
    expect(weekStart('2026-12-06')).toBe('2026-11-30');
    expect(weekStart('2027-01-01')).toBe('2026-12-28');
  });
});
