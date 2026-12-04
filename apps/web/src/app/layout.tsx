import { BRAND } from '@pbm/shared';
import { THEME_COOKIE } from '@pbm/ui';
import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import type { ReactNode } from 'react';
import { SiteFooter } from '@/components/site-footer';
import { SiteHeader } from '@/components/site-header';
import { siteOrigin } from '@/lib/site';
import './globals.css';

export const metadata: Metadata = {
  metadataBase: siteOrigin(),
  title: {
    default: `${BRAND.name}: book a photographer in Sri Lanka`,
    template: `%s | ${BRAND.name}`,
  },
  description: BRAND.description,
  openGraph: { siteName: BRAND.name, locale: 'en_LK', type: 'website' },
};

/** A scheme picked with the ThemeSwitch, or the system's when nobody picked one. */
async function colorScheme() {
  const chosen = (await cookies()).get(THEME_COOKIE)?.value;
  return chosen === 'light' || chosen === 'dark' ? chosen : 'light dark';
}

export default async function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <meta name="color-scheme" content={await colorScheme()} />
      </head>
      <body className="flex min-h-dvh flex-col">
        <SiteHeader />
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-20 sm:px-6">{children}</main>
        <SiteFooter />
      </body>
    </html>
  );
}
