import { describe, expect, it } from 'vitest';
import { buildAttributesSchema } from './attributes.js';

describe('buildAttributesSchema', () => {
  const schema = buildAttributesSchema('photography', ['hours', 'editedImages']);

  it('accepts the required attributes with optional ones left out', () => {
    expect(schema.safeParse({ hours: 2, editedImages: 40 }).success).toBe(true);
    expect(schema.safeParse({ hours: 2, editedImages: 40, albumIncluded: true }).success).toBe(
      true,
    );
  });

  it('rejects a missing required attribute', () => {
    expect(schema.safeParse({ hours: 2 }).success).toBe(false);
  });

  it('rejects an attribute the set does not define', () => {
    expect(schema.safeParse({ hours: 2, editedImages: 40, djSets: 3 }).success).toBe(false);
  });

  it('rejects free text where a number is expected', () => {
    expect(schema.safeParse({ hours: 'two', editedImages: 40 }).success).toBe(false);
  });

  it('refuses an unknown set or required key', () => {
    expect(() => buildAttributesSchema('dj', [])).toThrow(/Unknown attribute set/);
    expect(() => buildAttributesSchema('toString', [])).toThrow(/Unknown attribute set/);
    expect(() => buildAttributesSchema('photography', ['hour'])).toThrow(/does not define: hour/);
  });
});
