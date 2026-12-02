import { Module } from '@nestjs/common';
import { BillingModule } from '../billing/billing.module.js';
import { AdminVendorsController } from './admin-vendors.controller.js';
import { VendorApplicationController } from './vendor-application.controller.js';
import { VendorReviewService } from './vendor-review.service.js';
import { VendorsService } from './vendors.service.js';

@Module({
  imports: [BillingModule],
  controllers: [VendorApplicationController, AdminVendorsController],
  providers: [VendorsService, VendorReviewService],
})
export class VendorsModule {}
