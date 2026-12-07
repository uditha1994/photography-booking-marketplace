import { Module } from '@nestjs/common';
import { AdminModule } from './admin/admin.module.js';
import { AuditModule } from './audit/audit.module.js';
import { AvailabilityModule } from './availability/availability.module.js';
import { BillingModule } from './billing/billing.module.js';
import { BookingsModule } from './bookings/bookings.module.js';
import { CatalogModule } from './catalog/catalog.module.js';
import { ConfigModule } from './config/config.module.js';
import { HealthController } from './health.controller.js';
import { IdentityModule } from './identity/identity.module.js';
import { MessagingModule } from './messaging/messaging.module.js';
import { NotificationsModule } from './notifications/notifications.module.js';
import { PackagesModule } from './packages/packages.module.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { RateLimitModule } from './rate-limit/rate-limit.module.js';
import { ReviewsModule } from './reviews/reviews.module.js';
import { RootController } from './root.controller.js';
import { StorageModule } from './storage/storage.module.js';
import { VendorsModule } from './vendors/vendors.module.js';

@Module({
  imports: [
    ConfigModule,
    PrismaModule,
    AuditModule,
    RateLimitModule,
    StorageModule,
    IdentityModule,
    CatalogModule,
    VendorsModule,
    PackagesModule,
    AvailabilityModule,
    BookingsModule,
    MessagingModule,
    ReviewsModule,
    BillingModule,
    AdminModule,
    NotificationsModule,
  ],
  controllers: [RootController, HealthController],
})
export class AppModule {}
