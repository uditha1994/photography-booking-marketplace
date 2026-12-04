import { Module } from '@nestjs/common';
import { AvailabilityModule } from '../availability/availability.module.js';
import { BillingModule } from '../billing/billing.module.js';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { BookingsController } from './bookings.controller.js';
import { BookingsService } from './bookings.service.js';
import { EarningsController } from './earnings.controller.js';
import { EarningsService } from './earnings.service.js';

@Module({
  imports: [AvailabilityModule, BillingModule, NotificationsModule],
  controllers: [BookingsController, EarningsController],
  providers: [BookingsService, EarningsService],
  exports: [BookingsService],
})
export class BookingsModule {}
