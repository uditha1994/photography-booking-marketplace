import { z } from 'zod';

export const UserRole = z.enum(['CLIENT', 'VENDOR', 'ADMIN']);
export type UserRole = z.infer<typeof UserRole>;

export const BookingMode = z.enum(['INSTANT', 'QUOTE', 'BOTH']);
export type BookingMode = z.infer<typeof BookingMode>;
