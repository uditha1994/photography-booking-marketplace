import { z } from 'zod';
import { IsoDate } from './availability.js';
import { PublicPackage } from './marketplace.js';

export const BookingStatus = z.enum([
  'REQUESTED',
  'ACCEPTED',
  'DECLINED',
  'EXPIRED',
  'CONFIRMED',
  'COMPLETED',
  'CANCELLED',
]);
export type BookingStatus = z.infer<typeof BookingStatus>;

/** How long a vendor has to answer a request before it expires. */
export const BOOKING_RESPONSE_HOURS = 24;

/** The earliest event date a client can request, in days from today in Sri Lanka. */
export const BOOKING_MIN_DAYS_AHEAD = 1;

/** Statuses in which the two sides can see each other's email and phone number. */
export const CONTACT_VISIBLE_STATUSES: readonly BookingStatus[] = ['CONFIRMED', 'COMPLETED'];

export const BookingAction = z.enum(['accept', 'decline', 'cancel', 'confirm', 'complete']);
export type BookingAction = z.infer<typeof BookingAction>;

/** Who takes part in a booking. The system only ever expires requests. */
export const BookingParty = z.enum(['CLIENT', 'VENDOR']);
export type BookingParty = z.infer<typeof BookingParty>;

export interface BookingTransition {
  action: BookingAction;
  from: BookingStatus;
  to: BookingStatus;
  by: readonly BookingParty[];
}

/**
 * Every change a person can make, row for row with the table in
 * docs/architecture/booking-lifecycle.md. Anything not listed here is rejected. A vendor
 * withdraws from a request by declining it, so only the client cancels a request.
 */
export const BOOKING_TRANSITIONS: readonly BookingTransition[] = [
  { action: 'accept', from: 'REQUESTED', to: 'ACCEPTED', by: ['VENDOR'] },
  { action: 'decline', from: 'REQUESTED', to: 'DECLINED', by: ['VENDOR'] },
  { action: 'cancel', from: 'REQUESTED', to: 'CANCELLED', by: ['CLIENT'] },
  { action: 'confirm', from: 'ACCEPTED', to: 'CONFIRMED', by: ['VENDOR'] },
  { action: 'cancel', from: 'ACCEPTED', to: 'CANCELLED', by: ['CLIENT', 'VENDOR'] },
  { action: 'complete', from: 'CONFIRMED', to: 'COMPLETED', by: ['VENDOR'] },
  { action: 'cancel', from: 'CONFIRMED', to: 'CANCELLED', by: ['CLIENT', 'VENDOR'] },
];

/** The status an action leads to, or null when that party cannot take it from there. */
export function nextStatus(
  action: BookingAction,
  from: BookingStatus,
  party: BookingParty,
): BookingStatus | null {
  const rule = BOOKING_TRANSITIONS.find(
    (row) => row.action === action && row.from === from && row.by.includes(party),
  );
  return rule?.to ?? null;
}

/** The actions open to a party at a status, in the order a screen offers them. */
export function availableActions(from: BookingStatus, party: BookingParty): BookingAction[] {
  return BookingAction.options.filter((action) => nextStatus(action, from, party) !== null);
}

export const BookingRequestInput = z.object({
  packageId: z.uuid(),
  eventDate: IsoDate,
  district: z.string().min(1, 'Choose a district'),
  venue: z.string().trim().min(2, 'Say where the shoot is').max(200),
  clientNote: z
    .string()
    .trim()
    .max(1000)
    .optional()
    .transform((value) => value || undefined),
});
export type BookingRequestInput = z.infer<typeof BookingRequestInput>;

/** Each change names the status it expects to leave, so a stale screen cannot act twice. */
export const BookingTransitionInput = z.object({
  from: BookingStatus,
  note: z
    .string()
    .trim()
    .max(500)
    .optional()
    .transform((value) => value || undefined),
});
export type BookingTransitionInput = z.infer<typeof BookingTransitionInput>;

/** Sent with the slip as multipart form fields, so the amount arrives as text. */
export const DepositInput = z.object({
  amountCents: z.coerce
    .number('Enter the amount you paid')
    .int()
    .positive('Enter the amount you paid'),
  paidOn: IsoDate,
});
export type DepositInput = z.infer<typeof DepositInput>;

export const DepositStatus = z.enum(['SUBMITTED', 'CONFIRMED', 'REJECTED']);
export type DepositStatus = z.infer<typeof DepositStatus>;

export const Deposit = z.object({
  id: z.uuid(),
  amountCents: z.number().int(),
  paidOn: IsoDate,
  status: DepositStatus,
  submittedAt: z.iso.datetime(),
});
export type Deposit = z.infer<typeof Deposit>;

export const BookingEventView = z.object({
  fromStatus: BookingStatus.nullable(),
  toStatus: BookingStatus,
  /** Who made the change. Null when the system expired a request. */
  by: z.enum(['CLIENT', 'VENDOR', 'ADMIN']).nullable(),
  note: z.string().nullable(),
  at: z.iso.datetime(),
});
export type BookingEventView = z.infer<typeof BookingEventView>;

/** The other side's contact details, present only once a booking is confirmed. */
export const BookingContact = z.object({
  name: z.string(),
  email: z.email(),
  phone: z.string().nullable(),
});
export type BookingContact = z.infer<typeof BookingContact>;

export const BookingSummary = z.object({
  reference: z.string(),
  status: BookingStatus,
  eventDate: IsoDate,
  vendor: z.object({ slug: z.string(), displayName: z.string() }),
  clientName: z.string(),
  packageTitle: z.string(),
  totalCents: z.number().int(),
  depositCents: z.number().int(),
  expiresAt: z.iso.datetime(),
  createdAt: z.iso.datetime(),
  /** Messages from the other side the reader has not opened. */
  unreadMessages: z.number().int(),
  /** A deposit slip is waiting for the vendor to check. */
  depositSubmitted: z.boolean(),
});
export type BookingSummary = z.infer<typeof BookingSummary>;

export const BookingList = z.object({ items: z.array(BookingSummary) });
export type BookingList = z.infer<typeof BookingList>;

export const DisputeCategory = z.enum(['NO_SHOW', 'DEPOSIT', 'DELIVERY', 'CONDUCT', 'OTHER']);
export type DisputeCategory = z.infer<typeof DisputeCategory>;

export const DISPUTE_CATEGORY_LABELS: Record<DisputeCategory, string> = {
  NO_SHOW: 'Did not turn up',
  DEPOSIT: 'Deposit or payment',
  DELIVERY: 'Photos late or not as agreed',
  CONDUCT: 'Behaviour or safety',
  OTHER: 'Something else',
};

/** Bookings that can be reported: something was agreed, so something can go wrong. */
export const DISPUTABLE_STATUSES: readonly BookingStatus[] = [
  'ACCEPTED',
  'CONFIRMED',
  'COMPLETED',
  'CANCELLED',
];
/** Days after the event that a problem can still be reported. */
export const DISPUTE_WINDOW_DAYS = 60;

export const DisputeInput = z.object({
  category: DisputeCategory,
  reason: z
    .string()
    .trim()
    .min(20, 'Say what happened in a sentence or two')
    .max(2000, 'Keep it under 2,000 characters'),
});
export type DisputeInput = z.infer<typeof DisputeInput>;

export const DisputeView = z.object({
  id: z.uuid(),
  category: DisputeCategory,
  reason: z.string(),
  status: z.enum(['OPEN', 'RESOLVED']),
  openedBy: BookingParty,
  createdAt: z.iso.datetime(),
  resolution: z.string().nullable(),
  resolvedAt: z.iso.datetime().nullable(),
});
export type DisputeView = z.infer<typeof DisputeView>;

export const BookingDetail = BookingSummary.extend({
  /** Which side the reader is on. */
  viewer: BookingParty,
  district: z.object({ code: z.string(), name: z.string() }),
  venue: z.string(),
  clientNote: z.string().nullable(),
  /** The package as it was when the client asked, not as it is now. */
  package: PublicPackage,
  contact: BookingContact.nullable(),
  deposits: z.array(Deposit),
  events: z.array(BookingEventView),
  actions: z.array(BookingAction),
  /** Whether the client can send a deposit slip now. */
  canSubmitDeposit: z.boolean(),
  disputes: z.array(DisputeView),
  /** Whether the reader can report a problem now. */
  canDispute: z.boolean(),
});
export type BookingDetail = z.infer<typeof BookingDetail>;

/** How a status reads to a person. */
export const BOOKING_STATUS_LABELS: Record<BookingStatus, string> = {
  REQUESTED: 'Waiting for an answer',
  ACCEPTED: 'Accepted, deposit due',
  DECLINED: 'Declined',
  EXPIRED: 'No answer in time',
  CONFIRMED: 'Confirmed',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
};
