import { describe, expect, it } from 'vitest';
import { ListingQuery, spreadPackages } from './marketplace.js';

const id = '00000000-0000-4000-8000-000000000001';

describe('spreadPackages', () => {
  it('names the package when there is only one', () => {
    expect(spreadPackages([{ id, title: 'Birthday', priceCents: 2_800_000 }])).toEqual({
      kind: 'single',
      packageId: id,
      title: 'Birthday',
      priceCents: 2_800_000,
    });
  });

  it('gives a range, never a lone lowest price, when there are more', () => {
    const spread = spreadPackages([
      { id, title: 'Short', priceCents: 2_000_000 },
      { id, title: 'Long', priceCents: 6_000_000 },
      { id, title: 'Middle', priceCents: 3_500_000 },
    ]);
    expect(spread).toEqual({ kind: 'range', count: 3, lowCents: 2_000_000, highCents: 6_000_000 });
  });

  it('has nothing to say without packages', () => {
    expect(spreadPackages([])).toBeNull();
  });
});

describe('ListingQuery', () => {
  it('sorts by relevance unless asked otherwise', () => {
    expect(ListingQuery.parse({})).toEqual({ sort: 'relevance', page: 1 });
  });

  it('reads flags and pages from a query string', () => {
    expect(ListingQuery.parse({ femaleLed: 'true', drone: 'false', page: '2' })).toMatchObject({
      femaleLed: true,
      drone: false,
      page: 2,
    });
  });

  it('refuses a date that is not a calendar date', () => {
    expect(ListingQuery.safeParse({ date: '2026-02-30' }).success).toBe(false);
  });
});
