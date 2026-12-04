import type { ListingCard as Card } from '@pbm/shared';
import { ApertureMark, Tilt } from '@pbm/ui';
import Link from 'next/link';
import { PriceLine } from './price-line';
import { VendorFacts } from './vendor-facts';

/** A photographer as a lifted print: their work on top, the facts and packages below. */
export function ListingCard({ card }: { card: Card }) {
  return (
    <Tilt className="panel flex h-full flex-col overflow-hidden rounded-hero transition-shadow hover:shadow-lift">
      <div className="aspect-[4/3] bg-night">
        {card.cover ? (
          <img
            src={card.cover.url}
            alt={card.cover.altText}
            loading="lazy"
            className="size-full object-cover"
          />
        ) : (
          <div className="night-glow grid size-full place-items-center">
            <ApertureMark className="size-16 text-paper" />
          </div>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-3 p-5">
        <div>
          <h2 className="text-3xl">
            <Link
              href={`/photographers/${card.slug}`}
              className="no-underline after:absolute after:inset-0"
            >
              {card.displayName}
            </Link>
          </h2>
          <p className="text-ink-soft">{card.baseDistrict}</p>
        </div>
        <VendorFacts {...card} />
        <p className="text-sm text-ink-soft">{card.services.join(', ')}</p>
        <div className="mt-auto border-t-2 border-dashed border-line pt-3">
          <PriceLine spread={card.packages} />
        </div>
      </div>
    </Tilt>
  );
}
