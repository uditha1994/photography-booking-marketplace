import { BRAND, formatRupees } from '@pbm/shared';
import { z } from 'zod';

export const EmailTemplate = z.enum([
  'booking.requested',
  'booking.accepted',
  'booking.declined',
  'booking.expired',
  'booking.confirmed',
  'booking.cancelled',
  'booking.completed',
  'deposit.submitted',
  'deposit.rejected',
  'message.received',
  'review.received',
  'dispute.opened',
  'dispute.resolved',
]);
export type EmailTemplate = z.infer<typeof EmailTemplate>;

/** What every booking email needs. Stored with the outbox row as JSON. */
export const BookingEmailData = z.object({
  reference: z.string(),
  eventDate: z.iso.date(),
  vendorName: z.string(),
  clientName: z.string(),
  packageTitle: z.string(),
  /** Where the recipient reads the booking, on the web site. */
  path: z.string().startsWith('/'),
  depositCents: z.number().int().optional(),
  amountCents: z.number().int().optional(),
  expiresAt: z.iso.datetime().optional(),
  /** Who acted, as the recipient would name them. */
  actorName: z.string().optional(),
  note: z.string().optional(),
  /** A review's stars. */
  rating: z.number().int().min(1).max(5).optional(),
  /** A dispute's category, as people read it. */
  category: z.string().optional(),
});
export type BookingEmailData = z.infer<typeof BookingEmailData>;

export interface RenderedEmail {
  subject: string;
  text: string;
  html: string;
}

const day = (date: string) =>
  new Intl.DateTimeFormat('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${date}T00:00:00Z`));

const moment = (iso: string) =>
  new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'long',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Colombo',
  }).format(new Date(iso));

const escapeHtml = (value: string) =>
  value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');

interface Content {
  subject: string;
  lines: string[];
  action: string;
}

/** The words of each email. Short, and every one ends in a link to the booking. */
function content(template: EmailTemplate, data: BookingEmailData): Content {
  const date = day(data.eventDate);
  const money = (cents: number | undefined) => (cents === undefined ? '' : formatRupees(cents));
  const note = data.note ? [`They wrote: "${data.note}"`] : [];
  switch (template) {
    case 'booking.requested':
      return {
        subject: `New request for ${date} from ${data.clientName}`,
        lines: [
          `${data.clientName} asks for "${data.packageTitle}" on ${date}.`,
          data.expiresAt
            ? `Answer by ${moment(data.expiresAt)}, or the request expires.`
            : 'Answer within a day, or the request expires.',
        ],
        action: 'Answer the request',
      };
    case 'booking.accepted':
      return {
        subject: `${data.vendorName} accepted your booking for ${date}`,
        lines: [
          `${data.vendorName} can photograph "${data.packageTitle}" on ${date}.`,
          `Pay the ${money(data.depositCents)} deposit by bank transfer and send a photo of the slip. The date is yours once they receive it.`,
        ],
        action: 'Send the deposit slip',
      };
    case 'booking.declined':
      return {
        subject: `${data.vendorName} cannot take your booking for ${date}`,
        lines: [`${data.vendorName} declined your request for ${date}.`, ...note],
        action: 'See the booking',
      };
    case 'booking.expired':
      return {
        subject: `Your request for ${date} expired`,
        lines: [
          `${data.vendorName} did not answer your request for ${date} within a day, so it has expired.`,
          'You can send a request to another photographer.',
        ],
        action: 'See the booking',
      };
    case 'booking.confirmed':
      return {
        subject: `Confirmed: ${data.vendorName} on ${date}`,
        lines: [
          `${data.vendorName} received your deposit. Your booking for ${date} is confirmed.`,
          'Their phone number and email are now on the booking page.',
        ],
        action: 'See the booking',
      };
    case 'booking.cancelled':
      return {
        subject: `Booking ${data.reference} for ${date} was cancelled`,
        lines: [
          `${data.actorName ?? 'The other side'} cancelled the booking for ${date}.`,
          ...note,
        ],
        action: 'See the booking',
      };
    case 'booking.completed':
      return {
        subject: `How was ${data.vendorName}?`,
        lines: [
          `${data.vendorName} marked your booking on ${date} as complete. Thank you for booking through ${BRAND.name}.`,
          'A review helps the next client choose. Only clients with a completed booking can write one.',
        ],
        action: 'Write a review',
      };
    case 'deposit.submitted':
      return {
        subject: `${data.clientName} sent a deposit slip for ${date}`,
        lines: [
          `${data.clientName} says they paid ${money(data.amountCents)}.`,
          'Check your account, then confirm the booking. Confirming holds the date and shares contact details.',
        ],
        action: 'Check the slip',
      };
    case 'deposit.rejected':
      return {
        subject: `${data.vendorName} has not received your deposit`,
        lines: [
          `${data.vendorName} has not received the ${money(data.amountCents)} your slip shows.`,
          'Check the transfer with your bank, then send the slip again.',
        ],
        action: 'Send the slip again',
      };
    case 'review.received':
      return {
        subject: `${data.clientName} reviewed your booking for ${date}`,
        lines: [
          `${data.clientName} gave ${data.rating ?? 0} out of 5 stars for "${data.packageTitle}".`,
          'You can answer once, in public, below the review.',
        ],
        action: 'Read the review',
      };
    case 'dispute.opened':
      return {
        subject: `A problem was reported on booking ${data.reference}`,
        lines: [
          `${data.actorName ?? 'The other side'} reported a problem with the booking for ${date}: ${data.category ?? 'something else'}.`,
          `${BRAND.name} will look at the booking and its messages and write to you both. You can add to the conversation on the booking page.`,
        ],
        action: 'See the booking',
      };
    case 'dispute.resolved':
      return {
        subject: `The report on booking ${data.reference} is resolved`,
        lines: [
          `${BRAND.name} has looked into the booking for ${date}.`,
          ...(data.note ? [`Decision: ${data.note}`] : []),
        ],
        action: 'See the booking',
      };
    case 'message.received':
      return {
        subject: `New message about booking ${data.reference}`,
        lines: [`${data.actorName ?? 'The other side'} sent you a message about ${date}.`],
        action: 'Read the message',
      };
  }
}

/**
 * Renders an email as plain text and as simple HTML. Message bodies are never
 * copied into email, so nothing masked in the app can leak through the inbox.
 */
export function renderEmail(
  template: EmailTemplate,
  data: BookingEmailData,
  recipientName: string,
  webOrigin: string,
): RenderedEmail {
  const { subject, lines, action } = content(template, data);
  const link = new URL(data.path, webOrigin).toString();
  const greeting = `Hello ${recipientName},`;
  const footer = `Booking ${data.reference}. You get this email because you have a booking on ${BRAND.name}.`;

  const text = [greeting, '', ...lines, '', `${action}: ${link}`, '', footer].join('\n');
  const html = `<!doctype html>
<html lang="en"><body style="margin:0;background:#ecede8;font-family:Arial,sans-serif;color:#1a1612">
<div style="max-width:560px;margin:0 auto;padding:24px">
<p style="font-size:22px;font-weight:bold;margin:0 0 16px">${escapeHtml(BRAND.name)}</p>
<div style="background:#fbfbf8;border:1px solid #cdcdc3;border-radius:10px;padding:24px">
<p style="margin:0 0 12px">${escapeHtml(greeting)}</p>
${lines.map((line) => `<p style="margin:0 0 12px;line-height:1.5">${escapeHtml(line)}</p>`).join('\n')}
<p style="margin:20px 0 0"><a href="${escapeHtml(link)}" style="display:inline-block;background:#f2b705;color:#1a1612;font-weight:bold;text-decoration:none;padding:12px 20px;border-radius:6px">${escapeHtml(action)}</a></p>
</div>
<p style="font-size:13px;color:#59524a;margin:16px 0 0">${escapeHtml(footer)}</p>
</div></body></html>`;
  return { subject, text, html };
}
