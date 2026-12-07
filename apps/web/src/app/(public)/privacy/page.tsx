import { BRAND } from '@pbm/shared';
import type { Metadata } from 'next';
import { LegalPage } from '@/components/legal-page';

export const metadata: Metadata = {
  title: 'Privacy notice',
  description: `What ${BRAND.name} stores about you, who sees it, and why.`,
};

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy notice" updated="2026-12-04">
      <h2>What we store</h2>
      <ul>
        <li>Your name, email address, phone number and a scrambled form of your password.</li>
        <li>Bookings, messages, deposit slips and reviews, as the record of what was agreed.</li>
        <li>
          For photographers: profile, portfolio and the identity document sent for verification.
        </li>
      </ul>

      <h2>Who sees it</h2>
      <ul>
        <li>
          The other side of a booking sees your phone number and email only once the booking is
          confirmed.
        </li>
        <li>Deposit slips are seen by the client, the photographer and {BRAND.name} staff.</li>
        <li>
          A review shows your first name and the first letter of your last name. Contact details
          written in it are hidden.
        </li>
        <li>
          Identity documents are seen only by the {BRAND.name} staff who verify photographers. Each
          time staff open one, or read a booking’s messages for a reported problem, it is recorded.
        </li>
      </ul>

      <h2>Email</h2>
      <p>
        We email you when something happens on your booking. We do not send advertising, and we do
        not sell or share your details.
      </p>

      <h2>Cookies</h2>
      <p>
        We set a cookie to keep you signed in and one to remember light or dark mode. There are no
        advertising or tracking cookies.
      </p>

      <h2>Your rights</h2>
      <p>
        You can ask for a copy of what we hold about you, or for your account to be closed, by
        writing from the email address on your account. Booking records are kept while either side
        might still need them for a dispute.
      </p>
    </LegalPage>
  );
}
