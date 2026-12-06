import { BRAND } from '@pbm/shared';
import { ViewfinderMark } from '@pbm/ui';
import Link from 'next/link';

const links = [
  { href: '/how-it-works', label: 'How booking works' },
  { href: '/terms', label: 'Terms of use' },
  { href: '/refunds', label: 'Deposits and cancellations' },
  { href: '/privacy', label: 'Privacy notice' },
];

export function SiteFooter() {
  return (
    <footer className="on-stage">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-8 gap-y-4 px-4 py-8 sm:px-6">
        <p className="flex items-center gap-2">
          <ViewfinderMark className="size-6" />
          <span>{BRAND.name}. Made for photographers and clients in Sri Lanka.</span>
        </p>
        <nav aria-label="About the site">
          <ul className="flex flex-wrap gap-x-5 gap-y-2">
            {links.map((link) => (
              <li key={link.href}>
                <Link href={link.href}>{link.label}</Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </footer>
  );
}
