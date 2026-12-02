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
