import { Body, Controller, Delete, Get, HttpCode, Param, Put, Query } from '@nestjs/common';
import {
  addDays,
  type AvailabilityList,
  AvailabilityRange,
  BlockDateInput,
  IsoDate,
  type SessionUser,
  todayInSriLanka,
  type UnavailableDay,
} from '@pbm/shared';
import { z } from 'zod';
import { CurrentUser, Roles } from '../common/decorators.js';
import { ZodPipe } from '../common/zod.pipe.js';
import { AvailabilityService } from './availability.service.js';

/** Without a range, the next three months. */
const RangeQuery = z
  .object({ from: IsoDate.optional(), to: IsoDate.optional() })
  .transform(({ from = todayInSriLanka(), to }) => ({ from, to: to ?? addDays(from, 92) }))
  .pipe(AvailabilityRange);

/** The signed-in vendor's unavailable days. */
@Roles('VENDOR')
@Controller('vendor/availability')
export class VendorAvailabilityController {
  constructor(private readonly availability: AvailabilityService) {}

  @Get()
  list(
    @CurrentUser() user: SessionUser,
    @Query(new ZodPipe(RangeQuery)) range: AvailabilityRange,
  ): Promise<AvailabilityList> {
    return this.availability.list(user.id, range);
  }

  @Put(':date')
  block(
    @CurrentUser() user: SessionUser,
    @Param('date', new ZodPipe(IsoDate)) date: string,
    @Body(new ZodPipe(BlockDateInput)) input: BlockDateInput,
  ): Promise<UnavailableDay> {
    return this.availability.block(user.id, date, input.note);
  }

  @Delete(':date')
  @HttpCode(204)
  unblock(
    @CurrentUser() user: SessionUser,
    @Param('date', new ZodPipe(IsoDate)) date: string,
  ): Promise<void> {
    return this.availability.unblock(user.id, date);
  }
}
