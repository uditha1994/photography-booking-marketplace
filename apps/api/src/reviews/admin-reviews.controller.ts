import { Body, Controller, Get, Param, ParseUUIDPipe, Put, Query } from '@nestjs/common';
import {
  type AdminReviewList,
  AdminReviewQuery,
  ReviewModeration,
  type SessionUser,
} from '@pbm/shared';
import { CurrentUser, Roles } from '../common/decorators.js';
import { ZodPipe } from '../common/zod.pipe.js';
import { ReviewsService } from './reviews.service.js';

@Roles('ADMIN')
@Controller('admin/reviews')
export class AdminReviewsController {
  constructor(private readonly reviews: ReviewsService) {}

  @Get()
  list(@Query(new ZodPipe(AdminReviewQuery)) query: AdminReviewQuery): Promise<AdminReviewList> {
    return this.reviews.adminList(query.hidden);
  }

  /** Hides a review from the public with a reason, or shows it again. */
  @Put(':id/moderation')
  moderate(
    @CurrentUser() user: SessionUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodPipe(ReviewModeration)) input: ReviewModeration,
  ): Promise<AdminReviewList> {
    return this.reviews.moderate(user.id, id, input);
  }
}
