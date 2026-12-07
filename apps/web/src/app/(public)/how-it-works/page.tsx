import { BRAND, DISPUTE_WINDOW_DAYS, REVIEW_WINDOW_DAYS } from '@pbm/shared';
import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'How booking works',
  description: `How a booking moves on ${BRAND.name}: request, accept, deposit, confirm, and a review once the work is done.`,
};

const steps = [
  {
    title: 'Choose a package',
    text: 'Every package states its price, deposit, hours, edited images and what is included. There are no "starting from" prices.',
  },
  {
    title: 'Send a request',
    text: 'Pick the date and venue. The photographer has a day to accept or decline, or the request expires and you can ask someone else.',
  },
  {
    title: 'Pay the deposit',
    text: 'Once they accept, pay the deposit by bank transfer straight to the photographer and send a photo of the slip through the booking page.',
  },
  {
    title: 'Booking confirmed',
    text: 'When the photographer sees the money arrive, they confirm. The date is held for you and both sides see each other’s phone number and email.',
  },
  {
    title: 'The day, and a review',
    text: `After the event the photographer marks the booking complete. You then have ${REVIEW_WINDOW_DAYS} days to review it. Only a completed booking can be reviewed.`,
  },
];

export default function HowItWorksPage() {
  return (
    <article className="space-y-10 py-10">
      <header className="max-w-prose space-y-3">
        <h1 className="text-5xl sm:text-6xl">How booking works</h1>
        <p className="text-lg">
          {BRAND.name} records each booking from the first request to the review, so both sides know
          what was agreed and what happens next.
        </p>
      </header>
      <ol className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {steps.map((step, index) => (
          <li key={step.title} className="panel space-y-2 p-5">
            <p className="font-display text-4xl text-accent-text">{index + 1}</p>
            <h2 className="text-2xl">{step.title}</h2>
            <p>{step.text}</p>
          </li>
        ))}
      </ol>
      <section className="max-w-prose space-y-3">
        <h2 className="text-3xl">When something goes wrong</h2>
        <p>
          Either side can report a problem on an accepted, confirmed, completed or cancelled
          booking, up to {DISPUTE_WINDOW_DAYS} days after the event. The {BRAND.name} team reads the
          booking and its messages and writes to you both.
        </p>
        <p>
          Read the <Link href="/terms">terms</Link>, the{' '}
          <Link href="/refunds">deposits and cancellations</Link> page and the{' '}
          <Link href="/privacy">privacy notice</Link>.
        </p>
      </section>
    </article>
  );
}
