import { Body, Controller, Get, Param, Put } from '@nestjs/common';
import {
  type AdminMetrics,
  type FeatureFlagList,
  FeatureFlagUpdate,
  type SessionUser,
} from '@pbm/shared';
import { CurrentUser, Roles } from '../common/decorators.js';
import { ZodPipe } from '../common/zod.pipe.js';
import { AdminMetricsService } from './admin-metrics.service.js';
import { FeatureFlagsService } from './feature-flags.service.js';

@Roles('ADMIN')
@Controller('admin')
export class AdminController {
  constructor(
    private readonly flags: FeatureFlagsService,
    private readonly metrics: AdminMetricsService,
  ) {}

  @Get('feature-flags')
  featureFlags(): Promise<FeatureFlagList> {
    return this.flags.list();
  }

  @Put('feature-flags/:key')
  setFlag(
    @CurrentUser() user: SessionUser,
    @Param('key') key: string,
    @Body(new ZodPipe(FeatureFlagUpdate)) input: FeatureFlagUpdate,
  ): Promise<FeatureFlagList> {
    return this.flags.set(user.id, key, input.enabled);
  }

  @Get('metrics')
  summary(): Promise<AdminMetrics> {
    return this.metrics.summary();
  }
}
