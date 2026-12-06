import { Body, Controller, Get, HttpCode, Param, Post } from '@nestjs/common';
import { type BookingReview, ReviewInput, ReviewReplyInput, type SessionUser } from '@pbm/shared';
import { CurrentUser, Roles } from '../common/decorators.js';
import { ZodPipe } from '../common/zod.pipe.js';
import { ReviewsService } from './reviews.service.js';

/** The review on one booking, for the two people in it. */
@Roles('CLIENT', 'VENDOR')
@Controller('bookings/:reference/review')
export class ReviewsController {
  constructor(private readonly reviews: ReviewsService) {}

  @Get()
  get(
    @CurrentUser() user: SessionUser,
    @Param('reference') reference: string,
  ): Promise<BookingReview> {
    return this.reviews.forBooking(user, reference);
  }

  @Roles('CLIENT')
  @Post()
  write(
    @CurrentUser() user: SessionUser,
    @Param('reference') reference: string,
    @Body(new ZodPipe(ReviewInput)) input: ReviewInput,
  ): Promise<BookingReview> {
    return this.reviews.write(user, reference, input);
  }

  @Roles('VENDOR')
  @Post('reply')
  @HttpCode(200)
  reply(
    @CurrentUser() user: SessionUser,
    @Param('reference') reference: string,
    @Body(new ZodPipe(ReviewReplyInput)) input: ReviewReplyInput,
  ): Promise<BookingReview> {
    return this.reviews.reply(user, reference, input);
  }
}
