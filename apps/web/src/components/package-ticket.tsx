import { type AttributeField, attributeFields, formatRupees } from '@pbm/shared';

export interface TicketContent {
  label: string;
  title: string;
  priceCents: number;
  depositCents: number;
  attributes: Record<string, number | boolean | undefined>;
}

function describe(field: AttributeField, value: number | boolean | undefined): string {
  if (value === undefined) return 'Not stated';
  if (field.kind === 'boolean') return value ? 'Included' : 'Not included';
  return String(value);
}

/** A package as a client reads it: what they pay and everything it includes. */
export function PackageTicket({
  label,
  title,
  priceCents,
  depositCents,
  attributes,
}: TicketContent) {
  return (
    <article aria-label={title || label} className="p-6 sm:p-7">
      <p className="text-sm font-semibold text-ink-soft">{label}</p>
      <h2 className="mt-1 text-3xl break-words">{title || 'Name your package'}</h2>
      <p className="mt-3 font-display text-5xl font-bold text-sapphire">
        {formatRupees(priceCents)}
      </p>
      <dl className="mt-5 grid grid-cols-2 gap-x-5 gap-y-2 text-sm">
        {Object.entries(attributeFields.photography).map(([key, field]) => (
          <div key={key} className="border-t border-line pt-2">
            <dt className="text-ink-soft">{field.label}</dt>
            <dd className="font-semibold">{describe(field, attributes[key])}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-6 border-t-2 border-dashed border-line pt-4 text-sm">
        A deposit of {formatRupees(depositCents)} holds the date. The rest is paid on the day.
      </p>
    </article>
  );
}
