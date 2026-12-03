import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Put } from '@nestjs/common';
import {
  PackageInput,
  type PackageOptions,
  type SessionUser,
  type VendorPackage,
  type VendorPackageList,
} from '@pbm/shared';
import { CurrentUser, Roles } from '../common/decorators.js';
import { ZodPipe } from '../common/zod.pipe.js';
import { PackagesService } from './packages.service.js';

/** The signed-in vendor's own packages. */
@Roles('VENDOR')
@Controller('vendor')
export class VendorPackagesController {
  constructor(private readonly packages: PackagesService) {}

  @Get('package-options')
  options(@CurrentUser() user: SessionUser): Promise<PackageOptions> {
    return this.packages.options(user.id);
  }

  @Get('packages')
  list(@CurrentUser() user: SessionUser): Promise<VendorPackageList> {
    return this.packages.list(user.id);
  }

  @Post('packages')
  create(
    @CurrentUser() user: SessionUser,
    @Body(new ZodPipe(PackageInput)) input: PackageInput,
  ): Promise<VendorPackage> {
    return this.packages.create(user.id, input);
  }

  @Put('packages/:id')
  update(
    @CurrentUser() user: SessionUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodPipe(PackageInput)) input: PackageInput,
  ): Promise<VendorPackage> {
    return this.packages.update(user.id, id, input);
  }

  @Post('packages/:id/publish')
  @HttpCode(200)
  publish(
    @CurrentUser() user: SessionUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<VendorPackage> {
    return this.packages.publish(user.id, id);
  }

  @Post('packages/:id/archive')
  @HttpCode(200)
  archive(
    @CurrentUser() user: SessionUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<VendorPackage> {
    return this.packages.archive(user.id, id);
  }
}
