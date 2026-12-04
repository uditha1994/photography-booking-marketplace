import { Controller, Get } from '@nestjs/common';
import type { EarningsSummary, SessionUser } from '@pbm/shared';
import { CurrentUser, Roles } from '../common/decorators.js';
import { EarningsService } from './earnings.service.js';

@Roles('VENDOR')
@Controller('vendor/earnings')
export class EarningsController {
  constructor(private readonly earnings: EarningsService) {}

  @Get()
  summary(@CurrentUser() user: SessionUser): Promise<EarningsSummary> {
    return this.earnings.summary(user.id);
  }
}
