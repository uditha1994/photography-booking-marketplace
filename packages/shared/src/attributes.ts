import { z } from 'zod';

/**
 * Every attribute a photography package can carry. A category lists which of
 * these it requires. Another service gets its own set beside this one.
 */
export const photographyAttributes = {
  hours: z.number().positive().max(72),
  shooters: z.number().int().min(1).max(20),
  editedImages: z.number().int().min(0).max(5000),
  rawDelivery: z.boolean(),
  albumIncluded: z.boolean(),
  droneIncluded: z.boolean(),
  videoIncluded: z.boolean(),
  travelRadiusKm: z.number().int().min(0).max(500),
  turnaroundDays: z.number().int().min(1).max(365),
} as const;

export const attributeSets = { photography: photographyAttributes } as const;
export type AttributeSetKey = keyof typeof attributeSets;

export function isAttributeSetKey(key: string): key is AttributeSetKey {
  return Object.hasOwn(attributeSets, key);
}

/** What a vendor states about themselves, by the same sets. */
export const vendorAttributeSets = {
  photography: z.strictObject({ droneLicensed: z.boolean() }),
} as const satisfies Record<AttributeSetKey, z.ZodType>;

/**
 * Builds the validator for one category. Unknown keys are rejected, and a
 * required key that the set does not define is a configuration error.
 */
export function buildAttributesSchema(setKey: string, requiredKeys: readonly string[]) {
  if (!isAttributeSetKey(setKey)) throw new Error(`Unknown attribute set: ${setKey}`);
  const set: Record<string, z.ZodType> = attributeSets[setKey];

  const unknown = requiredKeys.filter((key) => !Object.hasOwn(set, key));
  if (unknown.length > 0) {
    throw new Error(`Attribute set ${setKey} does not define: ${unknown.join(', ')}`);
  }

  const required = new Set(requiredKeys);
  return z.strictObject(
    Object.fromEntries(
      Object.entries(set).map(([key, schema]) => [
        key,
        required.has(key) ? schema : schema.optional(),
      ]),
    ),
  );
}

export type AttributeField =
  | { kind: 'number'; label: string; step: number; min: number; max: number }
  | { kind: 'boolean'; label: string };

/** How each attribute is asked for and shown. Keys match the set they describe. */
export const attributeFields = {
  photography: {
    hours: { kind: 'number', label: 'Hours of coverage', step: 0.5, min: 0.5, max: 72 },
    shooters: { kind: 'number', label: 'Photographers', step: 1, min: 1, max: 20 },
    editedImages: { kind: 'number', label: 'Edited images', step: 1, min: 0, max: 5000 },
    rawDelivery: { kind: 'boolean', label: 'Raw files included' },
    albumIncluded: { kind: 'boolean', label: 'Printed album included' },
    droneIncluded: { kind: 'boolean', label: 'Drone photos included' },
    videoIncluded: { kind: 'boolean', label: 'Video included' },
    travelRadiusKm: { kind: 'number', label: 'Travel included, km', step: 1, min: 0, max: 500 },
    turnaroundDays: { kind: 'number', label: 'Delivered within, days', step: 1, min: 1, max: 365 },
  },
} as const satisfies {
  [Set in AttributeSetKey]: Record<keyof (typeof attributeSets)[Set], AttributeField>;
};
