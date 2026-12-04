import { type AdminVendorList, VendorStatusChange } from '@pbm/shared';
import { Button, Textarea } from '@pbm/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { type FormEvent, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { changeVendorStatus, fetchVendors } from './api';
import { Tabs } from './tabs';

type Vendor = AdminVendorList['items'][number];

function VendorItem({ vendor }: { vendor: Vendor }) {
  const queryClient = useQueryClient();
  const [invalid, setInvalid] = useState<string | null>(null);
  const change = useMutation({
    mutationFn: (input: VendorStatusChange) => changeVendorStatus(vendor.vendorId, input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['vendors'] }),
  });

  function suspend(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const input = VendorStatusChange.safeParse({
      action: 'SUSPEND',
      reason: new FormData(event.currentTarget).get('reason'),
    });
    if (!input.success) {
      setInvalid(input.error.issues[0]?.message ?? 'Give a reason');
      return;
    }
    setInvalid(null);
    change.mutate(input.data);
  }

  return (
    <li className="space-y-3 py-5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <Link
          to={`/applications/${vendor.vendorId}`}
          className="text-lg font-semibold underline underline-offset-4"
        >
          {vendor.displayName}
        </Link>
        <span className="text-ink-soft">
          {vendor.district}, {vendor.publishedPackages} published{' '}
          {vendor.publishedPackages === 1 ? 'package' : 'packages'}
        </span>
      </div>
      <p role="alert" className="text-alert empty:hidden">
        {invalid ?? change.error?.message}
      </p>
      {vendor.status === 'SUSPENDED' ? (
        <div className="flex flex-wrap items-center gap-3">
          <p className="rounded-control bg-alert-soft px-3 py-1">{vendor.statusReason}</p>
          <Button
            variant="quiet"
            disabled={change.isPending}
            onClick={() => change.mutate({ action: 'REINSTATE' })}
          >
            Reinstate
          </Button>
        </div>
      ) : (
        vendor.status === 'APPROVED' && (
          <details>
            <summary className="cursor-pointer font-semibold">Suspend</summary>
            <form onSubmit={suspend} className="mt-3 max-w-xl space-y-3">
              <label htmlFor={`reason-${vendor.vendorId}`} className="block font-semibold">
                Reason
              </label>
              <p id={`reason-${vendor.vendorId}-hint`} className="text-ink-soft">
                The vendor reads this. Their profile and packages leave the marketplace at once.
                Bookings they already have stay as they are.
              </p>
              <Textarea
                id={`reason-${vendor.vendorId}`}
                name="reason"
                rows={2}
                aria-describedby={`reason-${vendor.vendorId}-hint`}
                required
              />
              <Button type="submit" variant="danger" disabled={change.isPending}>
                Suspend vendor
              </Button>
            </form>
          </details>
        )
      )}
    </li>
  );
}

export function VendorsPage() {
  const [params] = useSearchParams();
  const status = params.get('status') === 'SUSPENDED' ? 'SUSPENDED' : 'APPROVED';
  const list = useQuery({ queryKey: ['vendors', status], queryFn: () => fetchVendors(status) });

  return (
    <section className="space-y-4">
      <h1 className="text-5xl">Vendors</h1>
      <Tabs
        label="Vendor status"
        items={[
          { to: '/vendors', text: 'Approved', active: status === 'APPROVED' },
          { to: '/vendors?status=SUSPENDED', text: 'Suspended', active: status === 'SUSPENDED' },
        ]}
      />
      {list.isPending && <p>Loading</p>}
      {list.isError && <p role="alert">{list.error.message}</p>}
      {list.data?.items.length === 0 && <p>No vendors here.</p>}
      {list.data && list.data.items.length > 0 && (
        <ul className="panel divide-y divide-line px-5">
          {list.data.items.map((vendor) => (
            <VendorItem key={vendor.vendorId} vendor={vendor} />
          ))}
        </ul>
      )}
    </section>
  );
}
