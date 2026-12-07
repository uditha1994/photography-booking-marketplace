import {
  applyDecorators,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  MAX_UPLOAD_BYTES,
  PortfolioItemInput,
  type SessionUser,
  type VendorApplication,
  VendorProfileInput,
  VerificationFileInput,
} from '@pbm/shared';
import type { z } from 'zod';
import { CurrentUser, Roles } from '../common/decorators.js';
import { ZodPipe } from '../common/zod.pipe.js';
import { LIMITS } from '../rate-limit/limits.js';
import { RateLimit } from '../rate-limit/rate-limit.decorator.js';
import { VendorsService } from './vendors.service.js';

const ImageUpload = () =>
  applyDecorators(
    RateLimit([LIMITS.upload, 'user']),
    UseInterceptors(FileInterceptor('file', { limits: { fileSize: MAX_UPLOAD_BYTES, files: 1 } })),
  );

/** A vendor's own application. The signed-in user decides whose it is. */
@Roles('VENDOR')
@Controller('vendor/application')
export class VendorApplicationController {
  constructor(private readonly vendors: VendorsService) {}

  @Get()
  get(@CurrentUser() user: SessionUser): Promise<VendorApplication> {
    return this.vendors.getApplication(user.id);
  }

  @Put('profile')
  saveProfile(
    @CurrentUser() user: SessionUser,
    @Body(new ZodPipe(VendorProfileInput)) input: VendorProfileInput,
  ): Promise<VendorApplication> {
    return this.vendors.saveProfile(user.id, input);
  }

  @Post('portfolio')
  @ImageUpload()
  addPortfolioItem(
    @CurrentUser() user: SessionUser,
    @Body(new ZodPipe(PortfolioItemInput)) input: PortfolioItemInput,
    @UploadedFile() file: Express.Multer.File | undefined,
  ): Promise<VendorApplication> {
    return this.vendors.addPortfolioItem(user.id, input, file?.buffer);
  }

  @Delete('portfolio/:id')
  removePortfolioItem(
    @CurrentUser() user: SessionUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<VendorApplication> {
    return this.vendors.removePortfolioItem(user.id, id);
  }

  @Post('documents')
  @ImageUpload()
  saveDocument(
    @CurrentUser() user: SessionUser,
    @Body(new ZodPipe(VerificationFileInput)) input: z.output<typeof VerificationFileInput>,
    @UploadedFile() file: Express.Multer.File | undefined,
  ): Promise<VendorApplication> {
    return this.vendors.saveVerificationFile(user.id, input.kind, file?.buffer);
  }

  @Post('submit')
  @HttpCode(200)
  submit(@CurrentUser() user: SessionUser): Promise<VendorApplication> {
    return this.vendors.submit(user.id);
  }
}
