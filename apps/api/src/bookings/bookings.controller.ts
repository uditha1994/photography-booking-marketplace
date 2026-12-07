import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Res,
  StreamableFile,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  BookingAction,
  type BookingDetail,
  type BookingList,
  BookingRequestInput,
  BookingTransitionInput,
  DepositInput,
  DisputeInput,
  MAX_UPLOAD_BYTES,
  type SessionUser,
} from '@pbm/shared';
import type { Response } from 'express';
import { CurrentUser, Roles } from '../common/decorators.js';
import { ZodPipe } from '../common/zod.pipe.js';
import { LIMITS } from '../rate-limit/limits.js';
import { RateLimit } from '../rate-limit/rate-limit.decorator.js';
import { ActionInPath } from './action-in-path.js';
import { BookingsService } from './bookings.service.js';
import { DisputesService } from './disputes.service.js';

/**
 * One route per action rather than `:reference/:action`, which would also catch
 * sibling routes such as `:reference/messages`.
 */
const TRANSITION_PATHS = BookingAction.options.map((action) => `:reference/${action}`);

/**
 * Bookings for the two people in them. Every lookup filters by the signed-in user, so
 * someone else's booking is simply not found.
 */
@Roles('CLIENT', 'VENDOR')
@Controller('bookings')
export class BookingsController {
  constructor(
    private readonly bookings: BookingsService,
    private readonly disputes: DisputesService,
  ) {}

  @Roles('CLIENT')
  @RateLimit([LIMITS.bookingRequest, 'user'])
  @Post()
  request(
    @CurrentUser() user: SessionUser,
    @Body(new ZodPipe(BookingRequestInput)) input: BookingRequestInput,
  ): Promise<BookingDetail> {
    return this.bookings.request(user, input);
  }

  @Get()
  list(@CurrentUser() user: SessionUser): Promise<BookingList> {
    return this.bookings.list(user);
  }

  @Get(':reference')
  get(
    @CurrentUser() user: SessionUser,
    @Param('reference') reference: string,
  ): Promise<BookingDetail> {
    return this.bookings.get(user, reference);
  }

  @Roles('CLIENT')
  @RateLimit([LIMITS.upload, 'user'])
  @Post(':reference/deposits')
  @UseInterceptors(FileInterceptor('slip', { limits: { fileSize: MAX_UPLOAD_BYTES, files: 1 } }))
  submitDeposit(
    @CurrentUser() user: SessionUser,
    @Param('reference') reference: string,
    @Body(new ZodPipe(DepositInput)) input: DepositInput,
    @UploadedFile() slip: Express.Multer.File | undefined,
  ): Promise<BookingDetail> {
    return this.bookings.submitDeposit(user, reference, input, slip?.buffer);
  }

  @Roles('VENDOR')
  @Post(':reference/deposits/:id/reject')
  @HttpCode(200)
  rejectDeposit(
    @CurrentUser() user: SessionUser,
    @Param('reference') reference: string,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<BookingDetail> {
    return this.bookings.rejectDeposit(user, reference, id);
  }

  /** Reports a problem to the platform. The other side is told. */
  @RateLimit([LIMITS.report, 'user'])
  @Post(':reference/disputes')
  openDispute(
    @CurrentUser() user: SessionUser,
    @Param('reference') reference: string,
    @Body(new ZodPipe(DisputeInput)) input: DisputeInput,
  ): Promise<BookingDetail> {
    return this.disputes.open(user, reference, input);
  }

  /** Streams the slip, so there is no link that works without the session. */
  @Get(':reference/deposits/:id/slip')
  async slip(
    @CurrentUser() user: SessionUser,
    @Param('reference') reference: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Res({ passthrough: true }) response: Response,
  ): Promise<StreamableFile> {
    const { file, body } = await this.bookings.openSlip(user, reference, id);
    response.set({ 'Cache-Control': 'private, no-store' });
    return new StreamableFile(body, {
      type: file.contentType,
      length: file.sizeBytes,
      disposition: 'inline',
    });
  }

  /** accept, decline, cancel, confirm or complete. The body names the status it leaves. */
  @Post(TRANSITION_PATHS)
  @HttpCode(200)
  transition(
    @CurrentUser() user: SessionUser,
    @Param('reference') reference: string,
    @ActionInPath(new ZodPipe(BookingAction)) action: BookingAction,
    @Body(new ZodPipe(BookingTransitionInput)) input: BookingTransitionInput,
  ): Promise<BookingDetail> {
    return this.bookings.transition(user, reference, action, input);
  }
}
