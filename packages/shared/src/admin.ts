import { z } from 'zod';

export const FeatureFlag = z.object({
  key: z.string(),
  enabled: z.boolean(),
  description: z.string(),
});
export type FeatureFlag = z.infer<typeof FeatureFlag>;

export const FeatureFlagList = z.object({ items: z.array(FeatureFlag) });
export type FeatureFlagList = z.infer<typeof FeatureFlagList>;
