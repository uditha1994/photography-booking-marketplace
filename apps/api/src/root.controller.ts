import { Controller, Get } from '@nestjs/common';
import { Public } from './common/decorators.js';

/** Answers at the root, so opening the API address shows where to go. */
@Public()
@Controller()
export class RootController {
  @Get()
  index() {
    return { service: 'api', version: 'v1', health: '/health' };
  }
}
