import { ConflictException, ForbiddenException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service.js';

/** The vendor of a signed-in user, who must have been approved to sell. */
export async function requireApprovedVendor(prisma: PrismaService, userId: string) {
  const vendor = await prisma.vendor.findUnique({
    where: { userId },
    include: { vendorType: true },
  });
  if (!vendor) {
    throw new ConflictException({ code: 'PROFILE_REQUIRED', message: 'Save your profile first' });
  }
  if (vendor.status !== 'APPROVED') {
    throw new ForbiddenException({
      code: 'VENDOR_NOT_APPROVED',
      message: 'This opens once your application is approved',
    });
  }
  return vendor;
}
