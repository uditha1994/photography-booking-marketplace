import { Module } from '@nestjs/common';
import { FeatureFlagsService } from './feature-flags.service.js';
import { PublicFlagsController } from './public-flags.controller.js';

/** Its own module so any module can read a flag without importing all of admin. */
@Module({
  controllers: [PublicFlagsController],
  providers: [FeatureFlagsService],
  exports: [FeatureFlagsService],
})
export class FeatureFlagsModule {}
