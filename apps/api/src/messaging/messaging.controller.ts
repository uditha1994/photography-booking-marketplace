import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { MessageInput, type MessageThread, type MessageView, type SessionUser } from '@pbm/shared';
import { CurrentUser, Roles } from '../common/decorators.js';
import { ZodPipe } from '../common/zod.pipe.js';
import { LIMITS } from '../rate-limit/limits.js';
import { RateLimit } from '../rate-limit/rate-limit.decorator.js';
import { MessagingService } from './messaging.service.js';

/** Messages between the two people in a booking, and nobody else. */
@Roles('CLIENT', 'VENDOR')
@Controller('bookings/:reference/messages')
export class MessagingController {
  constructor(private readonly messaging: MessagingService) {}

  @Get()
  thread(
    @CurrentUser() user: SessionUser,
    @Param('reference') reference: string,
  ): Promise<MessageThread> {
    return this.messaging.thread(user, reference);
  }

  @RateLimit([LIMITS.message, 'user'])
  @Post()
  send(
    @CurrentUser() user: SessionUser,
    @Param('reference') reference: string,
    @Body(new ZodPipe(MessageInput)) input: MessageInput,
  ): Promise<MessageView> {
    return this.messaging.send(user, reference, input);
  }
}
