import { Controller, Get } from '@nestjs/common';
import type { FeatureFlagList } from '@pbm/shared';
import { Roles } from '../common/decorators.js';
import { PrismaService } from '../prisma/prisma.service.js';

@Roles('ADMIN')
@Controller('admin')
export class AdminController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('feature-flags')
  async featureFlags(): Promise<FeatureFlagList> {
    const items = await this.prisma.featureFlag.findMany({
      select: { key: true, enabled: true, description: true },
      orderBy: { key: 'asc' },
    });
    return { items };
  }
}
