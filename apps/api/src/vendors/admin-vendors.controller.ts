import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Res,
  StreamableFile,
} from '@nestjs/common';
import {
  type AdminVendorList,
  AdminVendorQuery,
  ApplicationDecision,
  type ApplicationDetail,
  type ApplicationList,
  ApplicationListQuery,
  type SessionUser,
  VendorStatusChange,
} from '@pbm/shared';
import type { Response } from 'express';
import { CurrentUser, Roles } from '../common/decorators.js';
import { ZodPipe } from '../common/zod.pipe.js';
import { StorageService } from '../storage/storage.service.js';
import { VendorReviewService } from './vendor-review.service.js';

@Roles('ADMIN')
@Controller('admin')
export class AdminVendorsController {
  constructor(
    private readonly reviews: VendorReviewService,
    private readonly storage: StorageService,
  ) {}

  @Get('vendor-applications')
  list(
    @Query(new ZodPipe(ApplicationListQuery)) query: ApplicationListQuery,
  ): Promise<ApplicationList> {
    return this.reviews.list(query);
  }

  @Get('vendor-applications/:vendorId')
  get(@Param('vendorId', ParseUUIDPipe) vendorId: string): Promise<ApplicationDetail> {
    return this.reviews.get(vendorId);
  }

  @Post('vendor-applications/:vendorId/decision')
  @HttpCode(200)
  decide(
    @CurrentUser() user: SessionUser,
    @Param('vendorId', ParseUUIDPipe) vendorId: string,
    @Body(new ZodPipe(ApplicationDecision)) input: ApplicationDecision,
  ): Promise<ApplicationDetail> {
    return this.reviews.decide(user.id, vendorId, input);
  }

  @Get('vendors')
  vendors(@Query(new ZodPipe(AdminVendorQuery)) query: AdminVendorQuery): Promise<AdminVendorList> {
    return this.reviews.listVendors(query.status);
  }

  @Post('vendors/:vendorId/status')
  @HttpCode(200)
  changeStatus(
    @CurrentUser() user: SessionUser,
    @Param('vendorId', ParseUUIDPipe) vendorId: string,
    @Body(new ZodPipe(VendorStatusChange)) input: VendorStatusChange,
  ): Promise<ApplicationDetail> {
    return this.reviews.changeStatus(user.id, vendorId, input);
  }

  /** Streams the document, so there is no link that works without the session. */
  @Get('documents/:id')
  async document(
    @CurrentUser() user: SessionUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Res({ passthrough: true }) response: Response,
  ): Promise<StreamableFile> {
    const file = await this.reviews.openDocument(user.id, id);
    const body = await this.storage.read(file);
    response.set({
      'Cache-Control': 'private, no-store',
      // The admin console shows it from its own host on the same site.
      'Cross-Origin-Resource-Policy': 'same-site',
    });
    return new StreamableFile(body, {
      type: file.contentType,
      length: file.sizeBytes,
      disposition: 'inline',
    });
  }
}
