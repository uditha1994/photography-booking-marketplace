'use client';

import {
  attributeFields,
  formatRupees,
  type PackageOptions,
  type VendorPackage,
} from '@pbm/shared';
import { controlClass, Input, PrintStack, Textarea } from '@pbm/ui';
import { type FormEvent, useMemo, useState } from 'react';
import { ActionForm } from '@/components/action-form';
import { Field } from '@/components/field';
import { PackageTicket, type TicketContent } from '@/components/package-ticket';
import type { ActionResult } from '@/lib/action-result';

const fields = Object.entries(attributeFields.photography);

function toCents(value: FormDataEntryValue | null): number {
  const number = Number(typeof value === 'string' ? value.replaceAll(',', '') : '');
  return Number.isFinite(number) ? Math.round(number * 100) : 0;
}

function readTicket(form: HTMLFormElement, serviceNames: Map<string, string>): TicketContent {
  const data = new FormData(form);
  const attributes: TicketContent['attributes'] = {};
  for (const [key, field] of fields) {
    const value = data.get(key);
    if (field.kind === 'boolean') attributes[key] = data.has(key);
    else if (typeof value === 'string' && value !== '') attributes[key] = Number(value);
  }
  return {
    label: serviceNames.get(String(data.get('service'))) ?? 'Your package',
    title: String(data.get('title') ?? ''),
    priceCents: toCents(data.get('price')),
    depositCents: toCents(data.get('deposit')),
    attributes,
  };
}

/** The package form beside the ticket a client will see, updated as the vendor types. */
export function PackageBuilder({
  options,
  initial,
  action,
}: {
  options: PackageOptions;
  initial: VendorPackage | null;
  action: (form: FormData) => Promise<ActionResult>;
}) {
  const services = useMemo(
    () => options.categories.flatMap((category) => category.services),
    [options],
  );
  const serviceNames = useMemo(
    () => new Map(services.map((service) => [service.slug, service.name])),
    [services],
  );
  const [serviceSlug, setServiceSlug] = useState(initial?.service.slug ?? '');
  const service = services.find((item) => item.slug === serviceSlug);
  const required = new Set(service?.requiredAttributes ?? []);
  const [ticket, setTicket] = useState<TicketContent>({
    label: initial?.service.name ?? 'Your package',
    title: initial?.title ?? '',
    priceCents: initial?.priceCents ?? 0,
    depositCents: initial?.depositCents ?? 0,
    attributes: initial?.attributes ?? {},
  });

  function update(event: FormEvent<HTMLDivElement>) {
    const form = (event.target as HTMLInputElement).form;
    if (!form) return;
    setServiceSlug(String(new FormData(form).get('service') ?? ''));
    setTicket(readTicket(form, serviceNames));
  }

  return (
    <div className="grid items-start gap-10 lg:grid-cols-[1fr_22rem]">
      <div className="panel p-5 sm:p-8" onInput={update} onChange={update}>
        <ActionForm
          action={action}
          submitLabel={initial ? 'Save changes' : 'Save package'}
          pendingLabel="Saving"
        >
          <Field
            id="service"
            label="What is this package for?"
            hint={
              service?.minPriceCents
                ? `The lowest price for ${service.name} is ${formatRupees(service.minPriceCents)}.`
                : undefined
            }
          >
            <select
              id="service"
              name="service"
              defaultValue={initial?.service.slug ?? ''}
              className={controlClass}
              aria-describedby={service?.minPriceCents ? 'service-hint' : undefined}
              required
            >
              <option value="" disabled>
                Choose a service
              </option>
              {options.categories.map((category) => (
                <optgroup key={category.slug} label={category.name}>
                  {category.services.map((item) => (
                    <option key={item.slug} value={item.slug}>
                      {item.name}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </Field>
          <Field id="title" label="Package name" hint="Clients see this first. Say what it is.">
            <Input
              id="title"
              name="title"
              defaultValue={initial?.title}
              minLength={3}
              maxLength={80}
              aria-describedby="title-hint"
              required
            />
          </Field>
          <Field id="description" label="Anything else the client should know">
            <Textarea
              id="description"
              name="description"
              rows={3}
              maxLength={1000}
              defaultValue={initial?.description ?? ''}
            />
          </Field>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field id="price" label="Price, Rs">
              <Input
                id="price"
                name="price"
                type="number"
                inputMode="numeric"
                min={1}
                step={1}
                defaultValue={initial ? initial.priceCents / 100 : undefined}
                required
              />
            </Field>
            <Field id="deposit" label="Deposit to hold the date, Rs">
              <Input
                id="deposit"
                name="deposit"
                type="number"
                inputMode="numeric"
                min={0}
                step={1}
                defaultValue={initial ? initial.depositCents / 100 : undefined}
                required
              />
            </Field>
          </div>
          <fieldset className="space-y-4">
            <legend className="font-display text-2xl font-bold">What is included</legend>
            <div className="grid gap-5 sm:grid-cols-2">
              {fields
                .filter(([, field]) => field.kind === 'number')
                .map(([key, field]) =>
                  field.kind === 'number' ? (
                    <Field key={key} id={key} label={field.label}>
                      <Input
                        id={key}
                        name={key}
                        type="number"
                        inputMode={field.step < 1 ? 'decimal' : 'numeric'}
                        min={field.min}
                        max={field.max}
                        step={field.step}
                        defaultValue={initial?.attributes[key] as number | undefined}
                        required={required.has(key)}
                      />
                    </Field>
                  ) : null,
                )}
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {fields
                .filter(([, field]) => field.kind === 'boolean')
                .map(([key, field]) => (
                  <label
                    key={key}
                    className="flex min-h-11 items-center gap-3 rounded-control border border-line px-3 has-checked:border-sapphire has-checked:bg-sapphire-soft"
                  >
                    <input
                      type="checkbox"
                      name={key}
                      defaultChecked={initial?.attributes[key] === true}
                      className="size-5 accent-sapphire"
                    />
                    {field.label}
                  </label>
                ))}
            </div>
          </fieldset>
        </ActionForm>
      </div>
      <aside aria-label="How clients will see it" className="lg:sticky lg:top-24">
        <p className="mb-4 font-semibold text-ink-soft">How clients will see it</p>
        <PrintStack className="mx-auto w-full max-w-sm">
          <PackageTicket {...ticket} />
        </PrintStack>
      </aside>
    </div>
  );
}
