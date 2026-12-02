import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { SiteHeader } from '@/components/site-header';
import './globals.css';

export const metadata: Metadata = {
  title: { default: 'Book a photographer in Sri Lanka', template: '%s | Photography booking' },
  description:
    'Find a verified photographer, book a defined package on a confirmed date, and read reviews from completed bookings.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <SiteHeader />
        <main className="mx-auto max-w-6xl px-4 pb-20 sm:px-6">{children}</main>
      </body>
    </html>
  );
}
