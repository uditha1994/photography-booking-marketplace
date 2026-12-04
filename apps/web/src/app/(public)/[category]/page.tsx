import type { Metadata } from 'next';
import { fetchCategories } from '@/lib/api';
import { CategoryListing, readFilters, type SearchParams } from './category-listing';

type Params = Promise<{ category: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { category } = await params;
  const { items } = await fetchCategories();
  const name = items.find((item) => item.slug === category)?.name;
  return name
    ? {
        title: `${name} photographers in Sri Lanka`,
        description: `Compare ${name.toLowerCase()} photography packages that state hours, images and delivery.`,
        alternates: { canonical: `/${category}` },
      }
    : {};
}

export default async function CategoryPage({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: SearchParams;
}) {
  const { category } = await params;
  return <CategoryListing category={category} filters={await readFilters(searchParams)} />;
}
