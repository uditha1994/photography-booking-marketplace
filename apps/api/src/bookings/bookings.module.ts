import { Module } from '@nestjs/common';
import { AvailabilityModule } from '../availability/availability.module.js';
import { BillingModule } from '../billing/billing.module.js';
import { BookingsController } from './bookings.controller.js';
import { BookingsService } from './bookings.service.js';

@Module({
  imports: [AvailabilityModule, BillingModule],
  controllers: [BookingsController],
  providers: [BookingsService],
})
export class BookingsModule {}
