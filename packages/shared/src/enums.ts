import { z } from 'zod';

export const UserRole = z.enum(['CLIENT', 'VENDOR', 'ADMIN']);
export type UserRole = z.infer<typeof UserRole>;

export const BookingMode = z.enum(['INSTANT', 'QUOTE', 'BOTH']);
export type BookingMode = z.infer<typeof BookingMode>;

export const VendorStatus = z.enum([
  'DRAFT',
  'PENDING_REVIEW',
  'APPROVED',
  'REJECTED',
  'SUSPENDED',
]);
export type VendorStatus = z.infer<typeof VendorStatus>;

export const Language = z.enum(['si', 'ta', 'en']);
export type Language = z.infer<typeof Language>;
