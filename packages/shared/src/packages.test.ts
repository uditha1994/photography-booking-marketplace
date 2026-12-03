import { describe, expect, it } from 'vitest';
import { attributeFields, attributeSets } from './attributes.js';
import { addDays, AvailabilityRange, todayInSriLanka } from './availability.js';
import { formatRupees, PackageInput } from './packages.js';

const input = {
  service: 'birthday',
  title: 'Birthday party',
  priceCents: 2_800_000,
  depositCents: 700_000,
  attributes: {},
};

describe('PackageInput', () => {
  it('accepts a deposit up to the price', () => {
    expect(PackageInput.safeParse({ ...input, depositCents: 2_800_000 }).success).toBe(true);
  });

  it('refuses a deposit above the price', () => {
    const result = PackageInput.safeParse({ ...input, depositCents: 2_800_001 });
    expect(result.error?.issues[0]?.path).toEqual(['depositCents']);
  });

  it('refuses a price in fractions of a cent', () => {
    expect(PackageInput.safeParse({ ...input, priceCents: 10.5 }).success).toBe(false);
  });
});

describe('formatRupees', () => {
  it('writes cents as rupees with separators', () => {
    expect(formatRupees(2_800_000)).toBe('Rs 28,000');
    expect(formatRupees(150)).toBe('Rs 1.5');
  });
});

describe('attribute fields', () => {
  it('describe every attribute of each set', () => {
    expect(Object.keys(attributeFields.photography).sort()).toEqual(
      Object.keys(attributeSets.photography).sort(),
    );
  });
});

describe('dates', () => {
  it('uses the Sri Lankan calendar day', () => {
    expect(todayInSriLanka(new Date('2026-12-03T20:00:00Z'))).toBe('2026-12-04');
    expect(todayInSriLanka(new Date('2026-12-03T18:00:00Z'))).toBe('2026-12-03');
  });

  it('adds days across months and years', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('limits a range', () => {
    expect(AvailabilityRange.safeParse({ from: '2026-12-01', to: '2026-11-01' }).success).toBe(
      false,
    );
    expect(AvailabilityRange.safeParse({ from: '2026-12-01', to: '2027-03-01' }).success).toBe(
      true,
    );
  });
});
