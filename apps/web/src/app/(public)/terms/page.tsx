import { BRAND, DISPUTE_WINDOW_DAYS, REVIEW_WINDOW_DAYS } from '@pbm/shared';
import type { Metadata } from 'next';
import Link from 'next/link';
import { LegalPage } from '@/components/legal-page';

export const metadata: Metadata = {
  title: 'Terms of use',
  description: `The terms for clients and photographers using ${BRAND.name}.`,
};

export default function TermsPage() {
  return (
    <LegalPage title="Terms of use" updated="2026-12-04">
      <p>
        {BRAND.name} is a marketplace where clients in Sri Lanka book photographers. These terms
        apply to everyone with an account. By creating an account you agree to them.
      </p>

      <h2>What {BRAND.name} does</h2>
      <p>
        We list photographers whose identity and work we have checked, show their packages with
        every inclusion stated, and record each booking. The agreement to photograph an event is
        between the client and the photographer. {BRAND.name} is not a party to it and does not take
        photographs.
      </p>

      <h2>Accounts</h2>
      <ul>
        <li>Give your real name, and an email address and phone number you use.</li>
        <li>
          Keep your password to yourself. You are responsible for what is done with your account.
        </li>
        <li>One person, one account. A photographer’s studio account belongs to that studio.</li>
      </ul>

      <h2>Bookings</h2>
      <ul>
        <li>A request asks for one package on one date. The photographer has a day to answer.</li>
        <li>
          The price and inclusions are fixed when the request is sent. Later edits to the package do
          not change a booking.
        </li>
        <li>
          A booking is confirmed when the photographer confirms they received the deposit. See{' '}
          <Link href="/refunds">deposits and cancellations</Link>.
        </li>
        <li>
          Phone numbers and email addresses are shared only once a booking is confirmed. Until then,
          talk through the booking’s messages. Contact details written in messages are hidden.
        </li>
      </ul>

      <h2>Photographers</h2>
      <ul>
        <li>List only work you made, and packages you will deliver as written.</li>
        <li>Answer requests within a day, and keep your calendar up to date.</li>
        <li>
          We may suspend a profile that breaks these terms, for example after repeated no-shows. We
          tell you why, and bookings you already have stay on record.
        </li>
      </ul>

      <h2>Reviews</h2>
      <p>
        Only the client of a completed booking can review it, once, within {REVIEW_WINDOW_DAYS}{' '}
        days. The photographer can answer once. We hide reviews that contain abuse, personal details
        or content unrelated to the booking, and tell both sides the reason. We do not hide a review
        because it is critical.
      </p>

      <h2>Problems and disputes</h2>
      <p>
        Either side can report a problem from the booking page up to {DISPUTE_WINDOW_DAYS} days
        after the event. We read the booking and its messages, may ask both sides for more, and
        write our decision to both. We may cancel a booking as part of a decision.
      </p>

      <h2>What is not allowed</h2>
      <ul>
        <li>Arranging to book outside {BRAND.name} to avoid the booking record.</li>
        <li>Fake reviews, fake slips or someone else’s photographs.</li>
        <li>Harassment, threats or discrimination in messages.</li>
      </ul>

      <h2>Contact</h2>
      <p>
        Write to us from the email address on your account and we will answer within two working
        days.
      </p>
    </LegalPage>
  );
}
