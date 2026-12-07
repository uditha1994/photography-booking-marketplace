import { BRAND, DISPUTE_WINDOW_DAYS } from '@pbm/shared';
import type { Metadata } from 'next';
import Link from 'next/link';
import { LegalPage } from '@/components/legal-page';

export const metadata: Metadata = {
  title: 'Deposits and cancellations',
  description: `How deposits, cancellations and refunds work on ${BRAND.name}.`,
};

export default function RefundsPage() {
  return (
    <LegalPage title="Deposits and cancellations" updated="2026-12-04">
      <h2>Deposits</h2>
      <p>
        Each package states its deposit. After the photographer accepts, the client pays the deposit
        by bank transfer directly to the photographer and sends a photo of the slip through the
        booking page. {BRAND.name} does not hold the money at this stage. The rest of the price is
        paid to the photographer on the day, unless you both agree otherwise in the booking’s
        messages.
      </p>

      <h2>Cancelling</h2>
      <ul>
        <li>
          Either side can cancel from the booking page while it is requested, accepted or confirmed.
        </li>
        <li>The reason is recorded on the booking and both sides get an email.</li>
        <li>Cancelling a confirmed booking frees the date in the photographer’s calendar.</li>
      </ul>

      <h2>Refunds</h2>
      <p>
        The refund rules for each kind of event, such as how much of a deposit is returned for a
        cancellation a month ahead, are being set with the first photographers and will be shown
        here and on every package before clients can book.
      </p>
      <p>
        Until then: if the photographer cancels, or does not turn up, the client should get the
        whole deposit back. Any other refund is agreed between the two of you, in the booking’s
        messages so there is a record.
      </p>

      <h2>If you cannot agree</h2>
      <p>
        Use <span className="font-semibold">Report a problem</span> on the booking page, up to{' '}
        {DISPUTE_WINDOW_DAYS} days after the event. The {BRAND.name} team reads the booking, the
        deposit slips and the messages, and writes a decision to you both. See the{' '}
        <Link href="/terms">terms</Link>.
      </p>
    </LegalPage>
  );
}
