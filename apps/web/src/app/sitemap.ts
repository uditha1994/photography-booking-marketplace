import type { MetadataRoute } from 'next';
import { fetchCategories, fetchSitemapVendors } from '@/lib/api';
import { siteOrigin } from '@/lib/site';

/** Built when asked for, not at build time, so it needs no API during the build. The
vendor list is cached for an hour. */
export const dynamic = 'force-dynamic';

/** The public pages: home, each category, each approved profile and the policy pages. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const origin = siteOrigin();
  const at = (path: string) => new URL(path, origin).toString();
  const [categories, vendors] = await Promise.all([fetchCategories(), fetchSitemapVendors()]);
  return [
    { url: at('/'), changeFrequency: 'daily', priority: 1 },
    ...categories.items.map((category) => ({
      url: at(`/${category.slug}`),
      changeFrequency: 'daily' as const,
      priority: 0.8,
    })),
    ...vendors.items.map((vendor) => ({
      url: at(`/photographers/${vendor.slug}`),
      lastModified: vendor.updatedAt,
      changeFrequency: 'weekly' as const,
      priority: 0.7,
    })),
    ...['/how-it-works', '/terms', '/refunds', '/privacy'].map((path) => ({
      url: at(path),
      changeFrequency: 'monthly' as const,
      priority: 0.3,
    })),
  ];
}
