import { type AdminCategory, CategoryUpdate, formatRupees } from '@pbm/shared';
import { Button, Input, StatusPill } from '@pbm/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { type FormEvent, useId, useState } from 'react';
import { fetchCategories, updateCategory } from './api';

const modeNames: Record<AdminCategory['bookingMode'], string> = {
  INSTANT: 'Packages',
  QUOTE: 'Quotes only',
  BOTH: 'Packages and quotes',
};

type Row = Pick<AdminCategory, 'id' | 'name' | 'isOpen' | 'minPriceCents'>;

export function CategoriesPage() {
  const categories = useQuery({ queryKey: ['categories'], queryFn: fetchCategories });

  return (
    <section className="space-y-6">
      <header className="space-y-2">
        <h1 className="text-5xl">Categories</h1>
        <p className="max-w-prose text-ink-soft">
          A closed category is hidden from clients and takes no new packages. A service with no
          minimum of its own uses its category&apos;s. Every change is recorded.
        </p>
      </header>
      {categories.isPending && <p>Loading</p>}
      {categories.isError && <p role="alert">{categories.error.message}</p>}
      {categories.data?.items.map((category) => (
        <article key={category.id} className="panel space-y-4 p-5 sm:p-7">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-3xl">{category.name}</h2>
            <StatusPill tone="neutral">{modeNames[category.bookingMode]}</StatusPill>
            <span className="text-sm text-ink-soft">{category.vendorType}</span>
          </div>
          <CategoryRow row={category} main />
          <details className="group">
            <summary className="cursor-pointer font-semibold">
              {category.services.length} services
            </summary>
            <ul className="mt-3 divide-y divide-line">
              {category.services.map((service) => (
                <li key={service.id} className="py-3">
                  <CategoryRow row={service} />
                </li>
              ))}
            </ul>
          </details>
        </article>
      ))}
    </section>
  );
}

/** Open or close one category or service, and set its minimum price. */
function CategoryRow({ row, main = false }: { row: Row; main?: boolean }) {
  const queryClient = useQueryClient();
  const id = useId();
  const [invalid, setInvalid] = useState<string | null>(null);
  const mutation = useMutation({
    mutationFn: (update: CategoryUpdate) => updateCategory(row.id, update),
    onSuccess: (list) => queryClient.setQueryData(['categories'], list),
  });

  function saveMinimum(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = String(new FormData(event.currentTarget).get('minimum') ?? '').trim();
    const update = CategoryUpdate.safeParse({
      minPriceCents: text === '' ? null : Math.round(Number(text) * 100),
    });
    if (!update.success) {
      setInvalid('Enter a whole number of rupees, or leave it empty for no minimum');
      return;
    }
    setInvalid(null);
    mutation.mutate(update.data);
  }

  return (
    <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
      <div className="flex min-w-40 flex-col gap-1">
        {!main && <span className="font-semibold">{row.name}</span>}
        <label className="inline-flex min-h-11 items-center gap-3">
          <input
            type="checkbox"
            role="switch"
            checked={row.isOpen}
            disabled={mutation.isPending}
            onChange={(event) => mutation.mutate({ isOpen: event.target.checked })}
            className="chaya-switch"
          />
          {row.isOpen ? 'Open' : 'Closed'}
        </label>
      </div>
      <form onSubmit={saveMinimum} className="flex flex-wrap items-end gap-2">
        <div className="space-y-1">
          <label htmlFor={`${id}-minimum`} className="block text-sm font-semibold">
            Lowest package price, Rs
          </label>
          <Input
            id={`${id}-minimum`}
            name="minimum"
            type="number"
            inputMode="numeric"
            min={1}
            step={1}
            placeholder="No minimum"
            defaultValue={row.minPriceCents === null ? '' : row.minPriceCents / 100}
            key={row.minPriceCents}
            className="w-40"
          />
        </div>
        <Button type="submit" variant="quiet" disabled={mutation.isPending}>
          Save
        </Button>
      </form>
      <p role="status" className="basis-full text-sm text-ink-soft empty:hidden">
        {mutation.isSuccess &&
          (row.minPriceCents === null
            ? 'Saved. No minimum price.'
            : `Saved. Lowest price ${formatRupees(row.minPriceCents)}.`)}
      </p>
      <p role="alert" className="basis-full text-sm text-alert empty:hidden">
        {invalid ?? mutation.error?.message}
      </p>
    </div>
  );
}
