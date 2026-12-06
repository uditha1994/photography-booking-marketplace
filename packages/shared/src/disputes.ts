import { z } from 'zod';
import { IsoDate } from './availability.js';
import {
  BookingEventView,
  BookingStatus,
  Deposit,
  DisputeCategory,
  DisputeView,
} from './bookings.js';

export const DisputeListQuery = z.object({
  status: z.enum(['OPEN', 'RESOLVED']).default('OPEN'),
});
export type DisputeListQuery = z.infer<typeof DisputeListQuery>;

export const DisputeNotesInput = z.object({ notes: z.string().trim().max(4000) });
export type DisputeNotesInput = z.infer<typeof DisputeNotesInput>;

export const DisputeResolveInput = z.object({
  resolution: z.string().trim().min(10, 'Say what was decided, for both sides to read').max(2000),
  /** Also cancel the booking, freeing the date. */
  cancelBooking: z.boolean().default(false),
});
export type DisputeResolveInput = z.infer<typeof DisputeResolveInput>;

export const AdminDisputeSummary = z.object({
  id: z.uuid(),
  reference: z.string(),
  category: DisputeCategory,
  status: z.enum(['OPEN', 'RESOLVED']),
  openedBy: z.enum(['CLIENT', 'VENDOR']),
  vendorName: z.string(),
  clientName: z.string(),
  eventDate: IsoDate,
  createdAt: z.iso.datetime(),
});
export type AdminDisputeSummary = z.infer<typeof AdminDisputeSummary>;

export const AdminDisputeList = z.object({ items: z.array(AdminDisputeSummary) });
export type AdminDisputeList = z.infer<typeof AdminDisputeList>;

const Person = z.object({ name: z.string(), email: z.string(), phone: z.string().nullable() });

/**
 * Everything an admin needs to decide: both sides' details and the messages as they
 * were written. Only admins see this.
 */
export const AdminDisputeDetail = z.object({
  dispute: DisputeView.extend({ notes: z.string().nullable() }),
  booking: z.object({
    reference: z.string(),
    status: BookingStatus,
    eventDate: IsoDate,
    venue: z.string(),
    district: z.string(),
    packageTitle: z.string(),
    totalCents: z.number().int(),
    depositCents: z.number().int(),
    vendor: Person.extend({ slug: z.string() }),
    client: Person,
  }),
  events: z.array(BookingEventView),
  deposits: z.array(Deposit),
  messages: z.array(
    z.object({ from: z.enum(['CLIENT', 'VENDOR']), body: z.string(), at: z.iso.datetime() }),
  ),
  /** Whether resolving can also cancel the booking. */
  canCancel: z.boolean(),
  otherDisputes: z.number().int(),
});
export type AdminDisputeDetail = z.infer<typeof AdminDisputeDetail>;
