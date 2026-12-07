import { describe, expect, it } from 'vitest';
import { ReviewInput, reviewerName, summariseRatings } from './reviews.js';

describe('reviews', () => {
  it('names a reviewer by first name and last initial', () => {
    expect(reviewerName('Nadee Perera')).toBe('Nadee P.');
    expect(reviewerName('  Kamal  de  silva ')).toBe('Kamal S.');
    expect(reviewerName('Madonna')).toBe('Madonna');
    expect(reviewerName('   ')).toBe('A client');
  });

  it('summarises ratings to one decimal place', () => {
    expect(summariseRatings([])).toEqual({ average: null, count: 0, counts: [0, 0, 0, 0, 0] });
    expect(summariseRatings([5, 4, 4])).toEqual({
      average: 4.3,
      count: 3,
      counts: [0, 0, 0, 2, 1],
    });
  });

  it('takes whole stars from one to five', () => {
    expect(ReviewInput.safeParse({ rating: '5' }).success).toBe(true);
    for (const rating of [0, 6, 4.5, 'x']) {
      expect(ReviewInput.safeParse({ rating }).success).toBe(false);
    }
  });
});
