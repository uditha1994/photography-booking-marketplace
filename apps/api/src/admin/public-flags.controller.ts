import { Controller, Get } from '@nestjs/common';
import type { PublicFlags } from '@pbm/shared';
import { Public } from '../common/decorators.js';
import { FeatureFlagsService } from './feature-flags.service.js';

@Public()
@Controller('flags')
export class PublicFlagsController {
  constructor(private readonly flags: FeatureFlagsService) {}

  @Get()
  get(): Promise<PublicFlags> {
    return this.flags.publicFlags();
  }
}
