import type { VendorApplication } from '@pbm/shared';
import { MIN_PORTFOLIO_ITEMS } from '@pbm/shared';
import { type StatusTone, StatusPill, Steps, Tilt } from '@pbm/ui';
import type { Metadata } from 'next';
import Link from 'next/link';
import { ActionForm } from '@/components/action-form';
import { PageHeading } from '@/components/page-heading';
import { requireRole } from '@/lib/session';
import { canSubmit, fetchApplication } from '@/lib/vendor-api';
import { submitApplication } from './actions';

export const metadata: Metadata = { title: 'Your studio' };

const statusText: Record<
  VendorApplication['status'],
  { label: string; tone: StatusTone; text: string }
> = {
  DRAFT: {
    label: 'Not sent',
    tone: 'neutral',
    text: 'Finish these three steps, then send your application for review.',
  },
  PENDING_REVIEW: {
    label: 'Under review',
    tone: 'waiting',
    text: 'We are reviewing your application. You cannot change it until we have decided.',
  },
  REJECTED: {
    label: 'Needs changes',
    tone: 'stopped',
    text: 'Make the changes below and send it again.',
  },
  APPROVED: { label: 'Approved', tone: 'done', text: 'You can still update your profile.' },
  SUSPENDED: {
    label: 'Suspended',
    tone: 'stopped',
    text: 'Your profile is not shown to clients.',
  },
};

export default async function VendorPage() {
  await requireRole('VENDOR');
  const application = await fetchApplication();
  const { label, tone, text } = statusText[application.status];
  const missing = new Set(application.missing);

  return (
    <>
      <PageHeading title="Your studio" status={<StatusPill tone={tone}>{label}</StatusPill>}>
        {text}
      </PageHeading>
      {application.rejectionReason && (
        <section className="rounded-panel bg-accent-soft p-5">
          <h2 className="text-2xl">What to change</h2>
          <p className="whitespace-pre-line">{application.rejectionReason}</p>
        </section>
      )}
      {application.status === 'SUSPENDED' && application.statusReason && (
        <section className="rounded-panel bg-alert-soft p-5">
          <h2 className="text-2xl">Why</h2>
          <p className="whitespace-pre-line">{application.statusReason}</p>
          <p className="mt-3 text-ink-soft">
            Bookings you already have stay as they are. Reply to the email we sent to talk it over.
          </p>
        </section>
      )}
      {application.status === 'APPROVED' && (
        <ul className="grid gap-5 sm:grid-cols-2" style={{ perspective: '1200px' }}>
          {[
            {
              href: '/vendor/bookings',
              title: 'Bookings',
              text: 'Answer requests within a day and confirm deposits.',
            },
            {
              href: '/vendor/earnings',
              title: 'Earnings',
              text: 'Booked work by month, deposits received and what is due on the day.',
            },
            {
              href: '/vendor/packages',
              title: 'Packages',
              text: 'Write what clients can book, with every inclusion stated.',
            },
            {
              href: '/vendor/calendar',
              title: 'Calendar',
              text: 'Block the days you are not free.',
            },
          ].map((card) => (
            <li key={card.href}>
              <Tilt className="on-stage film-edge h-full rounded-hero p-6 shadow-lift">
                <h2 className="text-4xl">
                  <Link href={card.href} className="no-underline after:absolute after:inset-0">
                    {card.title}
                  </Link>
                </h2>
                <p className="mt-2 text-ink-soft">{card.text}</p>
              </Tilt>
            </li>
          ))}
        </ul>
      )}
      <Steps
        steps={[
          {
            key: 'profile',
            title: <Link href="/vendor/profile">Profile</Link>,
            detail: 'Your name, where you work and what you offer',
            done: !missing.has('PROFILE'),
          },
          {
            key: 'portfolio',
            title: <Link href="/vendor/portfolio">Portfolio</Link>,
            detail: `At least ${MIN_PORTFOLIO_ITEMS} of your own photos`,
            done: !missing.has('PORTFOLIO'),
          },
          {
            key: 'identity',
            title: <Link href="/vendor/verification">Identity</Link>,
            detail: 'A photo of your ID and a selfie',
            done: !missing.has('ID_DOCUMENT') && !missing.has('SELFIE'),
          },
        ]}
      />
      {canSubmit(application) &&
        (missing.size === 0 ? (
          <ActionForm
            action={submitApplication}
            submitLabel="Send for review"
            pendingLabel="Sending"
          />
        ) : (
          <p className="text-ink-soft">You can send it once every step is done.</p>
        ))}
    </>
  );
}
