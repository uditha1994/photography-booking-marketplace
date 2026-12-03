import { Module } from '@nestjs/common';
import { PackagesService } from './packages.service.js';
import { VendorPackagesController } from './vendor-packages.controller.js';

@Module({ controllers: [VendorPackagesController], providers: [PackagesService] })
export class PackagesModule {}
