import type { ReactNode } from 'react';
import type { CategorySummary, District } from '@pbm/shared';
import { buttonVariants, controlClass, cn } from '@pbm/ui';

/**
 * Category, district and date. A plain GET form to /find, which turns it into the
 * category and district page, so it works without JavaScript.
 */
export function FindForm({
  categories,
  districts,
  values = {},
  tone = 'paper',
  children,
}: {
  categories: CategorySummary[];
  districts: District[];
  values?: { category?: string; district?: string; date?: string };
  tone?: 'paper' | 'night';
  children?: ReactNode;
}) {
  const label = cn('block text-sm font-semibold', tone === 'night' && 'text-paper');
  return (
    <form action="/find" method="get" className="grid gap-3 sm:grid-cols-3 sm:items-end">
      <div className="space-y-1">
        <label htmlFor="find-category" className={label}>
          What for
        </label>
        <select
          id="find-category"
          name="category"
          defaultValue={values.category ?? categories[0]?.slug}
          className={cn(controlClass, 'text-ink')}
          required
        >
          {categories.map((category) => (
            <option key={category.slug} value={category.slug}>
              {category.name}
            </option>
          ))}
        </select>
      </div>
      <div className="space-y-1">
        <label htmlFor="find-district" className={label}>
          Where
        </label>
        <select
          id="find-district"
          name="district"
          defaultValue={values.district ?? ''}
          className={cn(controlClass, 'text-ink')}
        >
          <option value="">Any district</option>
          {districts.map((district) => (
            <option key={district.code} value={district.code}>
              {district.name}
            </option>
          ))}
        </select>
      </div>
      <div className="space-y-1">
        <label htmlFor="find-date" className={label}>
          When
        </label>
        <input
          id="find-date"
          name="date"
          type="date"
          defaultValue={values.date}
          className={cn(controlClass, 'text-ink')}
        />
      </div>
      {children}
      <button
        type="submit"
        className={cn(
          buttonVariants({ variant: tone === 'night' ? 'light' : 'primary' }),
          'sm:col-span-3 sm:justify-self-start',
        )}
      >
        Find photographers
      </button>
    </form>
  );
}
