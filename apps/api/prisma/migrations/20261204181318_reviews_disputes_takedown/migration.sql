-- CreateEnum
CREATE TYPE "DisputeCategory" AS ENUM ('NO_SHOW', 'DEPOSIT', 'DELIVERY', 'CONDUCT', 'OTHER');

-- AlterTable
ALTER TABLE "Dispute" ADD COLUMN     "category" "DisputeCategory" NOT NULL DEFAULT 'OTHER';

-- AlterTable: vendorId is copied from each review's booking before it becomes required.
ALTER TABLE "Review" ADD COLUMN     "hiddenReason" TEXT,
ADD COLUMN     "repliedAt" TIMESTAMPTZ(3),
ADD COLUMN     "replyBody" TEXT,
ADD COLUMN     "vendorId" UUID;

UPDATE "Review" SET "vendorId" = "Booking"."vendorId"
FROM "Booking" WHERE "Booking"."id" = "Review"."bookingId";

ALTER TABLE "Review" ALTER COLUMN "vendorId" SET NOT NULL;

-- AlterTable
ALTER TABLE "Vendor" ADD COLUMN     "statusReason" TEXT;

-- CreateIndex
CREATE INDEX "Review_vendorId_isHidden_createdAt_idx" ON "Review"("vendorId", "isHidden", "createdAt");

-- AddForeignKey
ALTER TABLE "Review" ADD CONSTRAINT "Review_vendorId_fkey" FOREIGN KEY ("vendorId") REFERENCES "Vendor"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
