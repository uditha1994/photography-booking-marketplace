import { DISPUTE_CATEGORY_LABELS } from '@pbm/shared';
import { useQuery } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router';
import { fetchDisputes } from './api';
import { formatDate, formatDateTime } from './format';
import { Tabs } from './tabs';

export function DisputesPage() {
  const [params] = useSearchParams();
  const status = params.get('status') === 'RESOLVED' ? 'RESOLVED' : 'OPEN';
  const list = useQuery({
    queryKey: ['disputes', status],
    queryFn: () => fetchDisputes(status),
  });

  return (
    <section className="space-y-4">
      <h1 className="text-5xl">Disputes</h1>
      <Tabs
        label="Dispute status"
        items={[
          { to: '/disputes', text: 'Open', active: status === 'OPEN' },
          { to: '/disputes?status=RESOLVED', text: 'Resolved', active: status === 'RESOLVED' },
        ]}
      />
      {list.isPending && <p>Loading</p>}
      {list.isError && <p role="alert">{list.error.message}</p>}
      {list.data?.items.length === 0 && (
        <p>{status === 'OPEN' ? 'No problems are waiting.' : 'Nothing resolved yet.'}</p>
      )}
      {list.data && list.data.items.length > 0 && (
        <ul className="panel divide-y divide-line px-5">
          {list.data.items.map((item) => (
            <li
              key={item.id}
              className="flex flex-wrap items-baseline justify-between gap-x-4 py-4"
            >
              <div>
                <Link
                  to={`/disputes/${item.id}`}
                  className="text-lg font-semibold underline underline-offset-4"
                >
                  {DISPUTE_CATEGORY_LABELS[item.category]}, {item.reference}
                </Link>
                <p className="text-ink-soft">
                  {item.clientName} and {item.vendorName}, event on {formatDate(item.eventDate)}.
                  Reported by the {item.openedBy === 'CLIENT' ? 'client' : 'vendor'}.
                </p>
              </div>
              <span>{formatDateTime(item.createdAt)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
