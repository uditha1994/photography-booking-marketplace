import { Module } from '@nestjs/common';
import { BillingModule } from '../billing/billing.module.js';
import { ReviewsModule } from '../reviews/reviews.module.js';
import { AdminVendorsController } from './admin-vendors.controller.js';
import { MarketplaceController } from './marketplace.controller.js';
import { MarketplaceService } from './marketplace.service.js';
import { ShortlistController } from './shortlist.controller.js';
import { VendorApplicationController } from './vendor-application.controller.js';
import { VendorReviewService } from './vendor-review.service.js';
import { VendorsService } from './vendors.service.js';

@Module({
  imports: [BillingModule, ReviewsModule],
  controllers: [
    VendorApplicationController,
    AdminVendorsController,
    MarketplaceController,
    ShortlistController,
  ],
  providers: [VendorsService, VendorReviewService, MarketplaceService],
})
export class VendorsModule {}
