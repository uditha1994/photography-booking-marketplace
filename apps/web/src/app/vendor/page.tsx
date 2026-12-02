import type { ApplicationStep, VendorApplication } from '@pbm/shared';
import { MIN_PORTFOLIO_ITEMS } from '@pbm/shared';
import type { Metadata } from 'next';
import Link from 'next/link';
import { ActionForm } from '@/components/action-form';
import { requireRole } from '@/lib/session';
import { canSubmit, fetchApplication } from '@/lib/vendor-api';
import { submitApplication } from './actions';

export const metadata: Metadata = { title: 'Your application' };

const steps: { href: string; title: string; needs: string; keys: ApplicationStep[] }[] = [
  {
    href: '/vendor/profile',
    title: 'Profile',
    needs: 'Your name, where you work and what you offer',
    keys: ['PROFILE'],
  },
  {
    href: '/vendor/portfolio',
    title: 'Portfolio',
    needs: `At least ${MIN_PORTFOLIO_ITEMS} photos`,
    keys: ['PORTFOLIO'],
  },
  {
    href: '/vendor/verification',
    title: 'Identity',
    needs: 'A photo of your ID and a selfie',
    keys: ['ID_DOCUMENT', 'SELFIE'],
  },
];

const statusText: Record<VendorApplication['status'], { title: string; text: string }> = {
  DRAFT: {
    title: 'Your application',
    text: 'Finish these three steps, then send your application for review.',
  },
  PENDING_REVIEW: {
    title: 'Your application is under review',
    text: 'You cannot change it until we have decided.',
  },
  REJECTED: {
    title: 'Your application needs changes',
    text: 'Make the changes below and send it again.',
  },
  APPROVED: { title: 'Your application is approved', text: 'You can still update your profile.' },
  SUSPENDED: { title: 'Your account is suspended', text: 'Your profile is not shown to clients.' },
};

export default async function VendorPage() {
  await requireRole('VENDOR');
  const application = await fetchApplication();
  const { title, text } = statusText[application.status];

  return (
    <>
      <h1 className="text-4xl font-bold">{title}</h1>
      <p>{text}</p>
      {application.rejectionReason && (
        <div className="bg-marigold p-5">
          <h2 className="text-xl font-bold">What to change</h2>
          <p className="whitespace-pre-line">{application.rejectionReason}</p>
        </div>
      )}
      <ul className="border-t border-line">
        {steps.map((step) => {
          const done = !step.keys.some((key) => application.missing.includes(key));
          return (
            <li
              key={step.href}
              className="flex items-baseline justify-between gap-4 border-b border-line py-4"
            >
              <div>
                <Link
                  href={step.href}
                  className="text-lg font-semibold underline underline-offset-4"
                >
                  {step.title}
                </Link>
                <p className="text-ink-soft">{step.needs}</p>
              </div>
              <span className="whitespace-nowrap font-semibold">{done ? 'Done' : 'To do'}</span>
            </li>
          );
        })}
      </ul>
      {canSubmit(application) &&
        (application.missing.length === 0 ? (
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
