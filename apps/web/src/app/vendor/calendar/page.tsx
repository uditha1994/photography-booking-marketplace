import { addDays, AVAILABILITY_DAYS_AHEAD, todayInSriLanka } from '@pbm/shared';
import { buttonVariants } from '@pbm/ui';
import type { Metadata } from 'next';
import Link from 'next/link';
import { BackToApplication } from '@/components/back-to-application';
import { PageHeading } from '@/components/page-heading';
import { requireRole } from '@/lib/session';
import { fetchApplication, fetchAvailability } from '@/lib/vendor-api';
import { NotApprovedYet } from '../not-approved-yet';
import { addMonths, lastDayOfMonth, monthName, monthOf } from './month';
import { MonthGrid } from './month-grid';

export const metadata: Metadata = { title: 'Calendar' };

export default async function CalendarPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  await requireRole('VENDOR');
  const application = await fetchApplication();
  if (application.status !== 'APPROVED') return <NotApprovedYet title="Calendar" />;

  const today = todayInSriLanka();
  const lastBookable = addDays(today, AVAILABILITY_DAYS_AHEAD);
  const first = monthOf(today);
  const last = monthOf(lastBookable);
  const asked = (await searchParams).month ?? '';
  const month = /^\d{4}-\d{2}$/.test(asked) && asked >= first && asked <= last ? asked : first;
  const { items } = await fetchAvailability(`${month}-01`, lastDayOfMonth(month));

  return (
    <>
      <BackToApplication />
      <PageHeading title="Calendar">
        Press a day to block it, and press it again to free it. Clients cannot request a blocked or
        booked day.
      </PageHeading>
      <section aria-labelledby="month" className="panel space-y-6 p-4 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="month" className="text-4xl">
            {monthName(month)}
          </h2>
          <nav aria-label="Months" className="flex gap-2">
            {month > first ? (
              <Link
                href={`?month=${addMonths(month, -1)}`}
                className={buttonVariants({ variant: 'quiet' })}
              >
                Previous month
              </Link>
            ) : null}
            {month < last ? (
              <Link
                href={`?month=${addMonths(month, 1)}`}
                className={buttonVariants({ variant: 'quiet' })}
              >
                Next month
              </Link>
            ) : null}
          </nav>
        </div>
        <MonthGrid
          key={month}
          month={month}
          today={today}
          lastBookable={lastBookable}
          unavailable={items}
        />
        <dl className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
          {[
            ['chaya-day', 'Free'],
            ['chaya-day chaya-day-pressed', 'Blocked by you'],
            ['chaya-day chaya-day-booked', 'Booked'],
          ].map(([className, label]) => (
            <div key={label} className="flex items-center gap-2">
              <dt>
                <span aria-hidden="true" className={`${className} size-6! min-h-0! text-[0]`} />
              </dt>
              <dd>{label}</dd>
            </div>
          ))}
        </dl>
      </section>
    </>
  );
}
