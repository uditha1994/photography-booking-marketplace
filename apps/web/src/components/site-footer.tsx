import { BRAND } from '@pbm/shared';
import { ViewfinderMark } from '@pbm/ui';

export function SiteFooter() {
  return (
    <footer className="on-stage">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-8 sm:px-6">
        <p className="flex items-center gap-2">
          <ViewfinderMark className="size-6" />
          <span>{BRAND.name}. Made for photographers and clients in Sri Lanka.</span>
        </p>
      </div>
    </footer>
  );
}
