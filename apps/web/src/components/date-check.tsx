import type { DateCheck } from '@pbm/shared';
import { buttonVariants, controlClass } from '@pbm/ui';
import { longDate } from '@/lib/dates';

/** Asks whether the photographer is free on a date, with a plain GET form. */
export function DateCheckForm({ result }: { result: DateCheck | null }) {
  return (
    <form method="get" className="space-y-3">
      <div className="flex flex-wrap items-end gap-2">
        <div className="space-y-1">
          <label htmlFor="check-date" className="block text-sm font-semibold">
            Is this photographer free on
          </label>
          <input
            id="check-date"
            name="date"
            type="date"
            defaultValue={result?.date}
            className={controlClass}
            required
          />
        </div>
        <button type="submit" className={buttonVariants({ variant: 'quiet' })}>
          Check the date
        </button>
      </div>
      <p role="status" className="font-semibold empty:hidden">
        {result &&
          (result.available
            ? `Free on ${longDate(result.date)}.`
            : `Not available on ${longDate(result.date)}. Try another date.`)}
      </p>
    </form>
  );
}
