import { Module } from '@nestjs/common';
import { AvailabilityService } from './availability.service.js';
import { VendorAvailabilityController } from './vendor-availability.controller.js';

@Module({
  controllers: [VendorAvailabilityController],
  providers: [AvailabilityService],
  exports: [AvailabilityService],
})
export class AvailabilityModule {}
