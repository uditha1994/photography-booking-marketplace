import { Button } from '@pbm/ui';
import { useInfiniteQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { fetchApplications } from './api';
import { formatDateTime } from './format';

export function ApplicationsPage() {
  const list = useInfiniteQuery({
    queryKey: ['applications'],
    queryFn: ({ pageParam }) => fetchApplications(pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.nextCursor,
  });
  const items = list.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <section className="space-y-4">
      <h1 className="text-4xl font-bold">Vendor applications</h1>
      {list.isPending && <p>Loading</p>}
      {list.isError && <p role="alert">{list.error.message}</p>}
      {list.isSuccess && items.length === 0 && <p>No applications are waiting.</p>}
      {items.length > 0 && (
        <ul className="border-t border-line">
          {items.map((item) => (
            <li
              key={item.vendorId}
              className="flex flex-wrap items-baseline justify-between gap-x-4 border-b border-line py-4"
            >
              <div>
                <Link
                  to={`/applications/${item.vendorId}`}
                  className="text-lg font-semibold underline underline-offset-4"
                >
                  {item.displayName}
                </Link>
                <p className="text-ink-soft">
                  {item.vendorType}, {item.district}
                </p>
              </div>
              <span>Sent {formatDateTime(item.submittedAt)}</span>
            </li>
          ))}
        </ul>
      )}
      {list.hasNextPage && (
        <Button
          variant="quiet"
          disabled={list.isFetchingNextPage}
          onClick={() => list.fetchNextPage()}
        >
          Show more
        </Button>
      )}
    </section>
  );
}
