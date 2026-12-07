import { Module } from '@nestjs/common';
import { FeatureFlagsModule } from '../admin/feature-flags.module.js';
import { AvailabilityModule } from '../availability/availability.module.js';
import { BillingModule } from '../billing/billing.module.js';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { BookingsController } from './bookings.controller.js';
import { AdminDisputesController } from './admin-disputes.controller.js';
import { BookingsService } from './bookings.service.js';
import { DisputesService } from './disputes.service.js';
import { EarningsController } from './earnings.controller.js';
import { EarningsService } from './earnings.service.js';

@Module({
  imports: [AvailabilityModule, BillingModule, NotificationsModule, FeatureFlagsModule],
  controllers: [BookingsController, EarningsController, AdminDisputesController],
  providers: [BookingsService, EarningsService, DisputesService],
  exports: [BookingsService],
})
export class BookingsModule {}
