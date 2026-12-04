import { Module } from '@nestjs/common';
import { AdminCategoriesController } from './admin-categories.controller.js';
import { AdminMetricsService } from './admin-metrics.service.js';
import { AdminController } from './admin.controller.js';
import { FeatureFlagsModule } from './feature-flags.module.js';

@Module({
  imports: [FeatureFlagsModule],
  controllers: [AdminController, AdminCategoriesController],
  providers: [AdminMetricsService],
})
export class AdminModule {}
