import type { Metadata } from 'next';
import { fetchCategories, fetchDistricts } from '@/lib/api';
import { CategoryListing, readFilters, type SearchParams } from '../category-listing';

type Params = Promise<{ category: string; district: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { category, district } = await params;
  const [{ items: categories }, { items: districts }] = await Promise.all([
    fetchCategories(),
    fetchDistricts(),
  ]);
  const categoryName = categories.find((item) => item.slug === category)?.name;
  const districtName = districts.find((item) => item.code === district)?.name;
  return categoryName && districtName
    ? {
        title: `${categoryName} photographers in ${districtName}`,
        description: `Compare ${categoryName.toLowerCase()} photography packages in ${districtName}, with every inclusion stated.`,
        alternates: { canonical: `/${category}/${district}` },
      }
    : {};
}

export default async function CategoryDistrictPage({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: SearchParams;
}) {
  const { category, district } = await params;
  return (
    <CategoryListing
      category={category}
      district={district}
      filters={await readFilters(searchParams)}
    />
  );
}
