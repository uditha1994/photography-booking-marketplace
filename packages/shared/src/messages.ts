import { z } from 'zod';
import { BookingParty, type BookingStatus } from './bookings.js';

export const MESSAGE_MAX_LENGTH = 2000;

/** What replaces a phone number, email address or contact link before confirmation. */
export const CONTACT_PLACEHOLDER = '[shared once confirmed]';

/** Bookings that still take messages. Closed ones keep their thread to read. */
export const MESSAGING_OPEN_STATUSES: readonly BookingStatus[] = [
  'REQUESTED',
  'ACCEPTED',
  'CONFIRMED',
  'COMPLETED',
];

export const MessageInput = z.object({
  body: z
    .string()
    .trim()
    .min(1, 'Write a message')
    .max(MESSAGE_MAX_LENGTH, `Keep it under ${MESSAGE_MAX_LENGTH} characters`),
});
export type MessageInput = z.infer<typeof MessageInput>;

export const MessageView = z.object({
  id: z.uuid(),
  from: BookingParty,
  /** Whether the reader sent it. */
  mine: z.boolean(),
  body: z.string(),
  /** Whether contact details in the body were hidden from this reading. */
  masked: z.boolean(),
  at: z.iso.datetime(),
  readAt: z.iso.datetime().nullable(),
});
export type MessageView = z.infer<typeof MessageView>;

export const MessageThread = z.object({
  items: z.array(MessageView),
  canSend: z.boolean(),
  /** True until the booking is confirmed: contact details in messages are hidden. */
  contactsHidden: z.boolean(),
});
export type MessageThread = z.infer<typeof MessageThread>;

const NUMBER_WORDS = 'zero|oh|one|two|three|four|five|six|seven|eight|nine|double|triple';

const patterns: RegExp[] = [
  // name@example.com
  /[\p{L}\p{N}._%+-]+@[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)+/gu,
  // name at gmail dot com, name (at) gmail (dot) com, name [at] gmail [dot] com
  /[\p{L}\p{N}._%+-]+\s*[([{]?\s*\bat\b\s*[)\]}]?\s*[\p{L}\p{N}-]+(?:\s*[([{]?\s*\bdot\b\s*[)\]}]?\s*[\p{L}]{2,})+/giu,
  // Links, and the short links messaging and social apps use
  /\b(?:https?:\/\/|www\.)\S+/gi,
  /\b(?:wa\.me|t\.me|m\.me|fb\.me|viber\.click|instagram\.com|facebook\.com|tiktok\.com)\/\S*/gi,
  // @handle, but not a lone @ or an email (handled above)
  /(?<![\p{L}\p{N}])@[\p{L}\p{N}_.]{3,}/gu,
  // Seven or more number words in a row: "zero seven seven one two three..."
  new RegExp(`\\b(?:(?:${NUMBER_WORDS})[\\s,.-]*){7,}`, 'gi'),
];

// Runs of digits with spaces, dots, dashes or brackets between them.
const DIGIT_RUN = /(?:\+|\b)\d(?:[\s.\-()]{0,2}\d){7,14}\b/g;

/**
 * A phone number, not a price, date or time: nine to thirteen digits that start
 * like a number someone would dial.
 */
function looksLikePhone(match: string): boolean {
  const digits = match.replace(/\D/g, '');
  if (digits.length < 9 || digits.length > 13) return false;
  return match.startsWith('+') || digits.startsWith('0') || digits.startsWith('94');
}

/**
 * Hides phone numbers, email addresses, contact links and handles, including the
 * usual ways of spelling them out to get past a filter. Used by the API on every
 * message read before confirmation, and by the message box to warn as people type.
 */
export function maskContactDetails(
  text: string,
  placeholder: string = CONTACT_PLACEHOLDER,
): { text: string; masked: boolean } {
  let masked = false;
  let result = text;
  for (const pattern of patterns) {
    result = result.replace(pattern, () => {
      masked = true;
      return placeholder;
    });
  }
  result = result.replace(DIGIT_RUN, (match) => {
    if (!looksLikePhone(match)) return match;
    masked = true;
    return placeholder;
  });
  return { text: result, masked };
}
