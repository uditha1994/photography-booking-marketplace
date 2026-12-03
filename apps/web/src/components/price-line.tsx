import { formatRupees, type PackageSpread } from '@pbm/shared';

/**
 * A card's price: one package by name, or the range across several. The lowest
 * price never stands alone.
 */
export function PriceLine({ spread }: { spread: PackageSpread }) {
  if (spread.kind === 'single') {
    return (
      <p>
        <span className="block text-sm text-ink-soft">{spread.title}</span>
        <span className="font-display text-2xl font-bold text-sapphire">
          {formatRupees(spread.priceCents)}
        </span>
      </p>
    );
  }
  return (
    <p>
      <span className="block text-sm text-ink-soft">{spread.count} packages</span>
      <span className="font-display text-2xl font-bold text-sapphire">
        {formatRupees(spread.lowCents)} to {formatRupees(spread.highCents)}
      </span>
    </p>
  );
}
