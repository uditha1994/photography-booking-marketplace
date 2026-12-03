import { BRAND } from '@pbm/shared';
import { ApertureMark } from '@pbm/ui';

export function SiteFooter() {
  return (
    <footer className="on-night">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-8 sm:px-6">
        <p className="flex items-center gap-2">
          <ApertureMark className="size-6" />
          <span>
            {BRAND.name}, from ඡායාරූප: a photograph. Made for photographers and clients in Sri
            Lanka.
          </span>
        </p>
      </div>
    </footer>
  );
}
