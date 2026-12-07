import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import {
  type AdminDisputeDetail,
  type AdminDisputeList,
  DisputeListQuery,
  DisputeNotesInput,
  DisputeResolveInput,
  type SessionUser,
} from '@pbm/shared';
import { CurrentUser, Roles } from '../common/decorators.js';
import { ZodPipe } from '../common/zod.pipe.js';
import { DisputesService } from './disputes.service.js';

@Roles('ADMIN')
@Controller('admin/disputes')
export class AdminDisputesController {
  constructor(private readonly disputes: DisputesService) {}

  @Get()
  list(@Query(new ZodPipe(DisputeListQuery)) query: DisputeListQuery): Promise<AdminDisputeList> {
    return this.disputes.list(query.status);
  }

  @Get(':id')
  get(
    @CurrentUser() user: SessionUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<AdminDisputeDetail> {
    return this.disputes.detail(user.id, id);
  }

  @Put(':id/notes')
  notes(
    @CurrentUser() user: SessionUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodPipe(DisputeNotesInput)) input: DisputeNotesInput,
  ): Promise<AdminDisputeDetail> {
    return this.disputes.saveNotes(user.id, id, input.notes);
  }

  @Post(':id/resolve')
  @HttpCode(200)
  resolve(
    @CurrentUser() user: SessionUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodPipe(DisputeResolveInput)) input: DisputeResolveInput,
  ): Promise<AdminDisputeDetail> {
    return this.disputes.resolve(user.id, id, input);
  }
}
