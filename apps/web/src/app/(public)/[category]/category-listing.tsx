import { type Language, LISTING_PAGE_SIZE } from '@pbm/shared';
import { cn, controlClass } from '@pbm/ui';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { FindForm } from '@/components/find-form';
import { ListingCard } from '@/components/listing-card';
import { fetchCategories, fetchDistricts, fetchListing } from '@/lib/api';
import { longDate } from '@/lib/dates';

export type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const FILTERS = ['date', 'service', 'language', 'femaleLed', 'drone', 'sort', 'page'] as const;

const languageNames: Record<Language, string> = { si: 'Sinhala', ta: 'Tamil', en: 'English' };

/** The filters from the address, limited to the ones the API reads. */
export async function readFilters(searchParams: SearchParams): Promise<URLSearchParams> {
  const params = await searchParams;
  const query = new URLSearchParams();
  for (const key of FILTERS) {
    const value = params[key];
    if (typeof value === 'string' && value !== '') query.set(key, value);
  }
  return query;
}

export async function CategoryListing({
  category: categorySlug,
  district: districtCode,
  filters,
}: {
  category: string;
  district?: string;
  filters: URLSearchParams;
}) {
  const query = new URLSearchParams(filters);
  if (districtCode) query.set('district', districtCode);
  const [listing, { items: categories }, { items: districts }] = await Promise.all([
    fetchListing(categorySlug, query),
    fetchCategories(),
    fetchDistricts(),
  ]);
  const category = categories.find((item) => item.slug === categorySlug);
  if (!listing || !category) notFound();

  const date = filters.get('date') ?? undefined;
  const place = listing.district?.name ?? 'Sri Lanka';
  const pageLink = (page: number) => {
    const next = new URLSearchParams(filters);
    next.set('page', String(page));
    return `?${next.toString()}`;
  };
  const check = cn('inline-flex min-h-11 items-center gap-2');

  return (
    <div className="space-y-10 pt-8">
      <header className="on-night night-glow space-y-6 rounded-hero px-6 py-10 sm:px-10">
        <div className="space-y-2">
          <h1 className="text-5xl sm:text-6xl">
            {category.name} photographers in {place}
          </h1>
          <p className="text-paper/85">
            {listing.total === 1 ? '1 photographer' : `${listing.total} photographers`}
            {date ? ` free on ${longDate(date)}` : ''}. Every price comes with its package.
          </p>
        </div>
        <FindForm
          categories={categories}
          districts={districts}
          values={{ category: category.slug, district: listing.district?.code, date }}
          tone="night"
        >
          <details className="sm:col-span-3">
            <summary className="cursor-pointer font-semibold">More filters</summary>
            <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="space-y-1">
                <label htmlFor="find-service" className="block text-sm font-semibold">
                  Service
                </label>
                <select
                  id="find-service"
                  name="service"
                  defaultValue={filters.get('service') ?? ''}
                  className={cn(controlClass, 'text-ink')}
                >
                  <option value="">Any service</option>
                  {category.services.map((service) => (
                    <option key={service.slug} value={service.slug}>
                      {service.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label htmlFor="find-language" className="block text-sm font-semibold">
                  Speaks
                </label>
                <select
                  id="find-language"
                  name="language"
                  defaultValue={filters.get('language') ?? ''}
                  className={cn(controlClass, 'text-ink')}
                >
                  <option value="">Any language</option>
                  {Object.entries(languageNames).map(([code, name]) => (
                    <option key={code} value={code}>
                      {name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label htmlFor="find-sort" className="block text-sm font-semibold">
                  Order
                </label>
                <select
                  id="find-sort"
                  name="sort"
                  defaultValue={filters.get('sort') ?? 'relevance'}
                  className={cn(controlClass, 'text-ink')}
                >
                  <option value="relevance">Best match</option>
                  <option value="price-low">Lower priced packages first</option>
                  <option value="price-high">Higher priced packages first</option>
                </select>
              </div>
              <div className="flex flex-col justify-end">
                <label className={check}>
                  <input
                    type="checkbox"
                    name="femaleLed"
                    value="true"
                    defaultChecked={filters.get('femaleLed') === 'true'}
                    className="size-5 accent-padparadscha"
                  />
                  Female-led
                </label>
                <label className={check}>
                  <input
                    type="checkbox"
                    name="drone"
                    value="true"
                    defaultChecked={filters.get('drone') === 'true'}
                    className="size-5 accent-padparadscha"
                  />
                  Drone licence
                </label>
              </div>
            </div>
          </details>
        </FindForm>
      </header>

      {listing.items.length === 0 ? (
        <section className="panel space-y-3 p-8 text-center">
          <h2 className="text-3xl">No photographer matches yet</h2>
          <p className="text-ink-soft">Try another date, a nearby district or fewer filters.</p>
          <p>
            <Link href={`/${category.slug}`}>
              See every {category.name.toLowerCase()} photographer
            </Link>
          </p>
        </section>
      ) : (
        <ul
          className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3"
          style={{ perspective: '1400px' }}
          aria-label="Photographers"
        >
          {listing.items.map((card) => (
            <li key={card.slug} className="reveal">
              <ListingCard card={card} />
            </li>
          ))}
        </ul>
      )}

      {listing.pageCount > 1 && (
        <nav aria-label="Pages" className="flex flex-wrap items-center justify-center gap-3">
          {listing.page > 1 && <Link href={pageLink(listing.page - 1)}>Previous page</Link>}
          <span>
            Page {listing.page} of {listing.pageCount}, {LISTING_PAGE_SIZE} a page
          </span>
          {listing.page < listing.pageCount && (
            <Link href={pageLink(listing.page + 1)}>Next page</Link>
          )}
        </nav>
      )}
    </div>
  );
}
