import { redirect } from 'next/navigation';

const SLUG = /^[a-z0-9-]{1,60}$/;
const KEPT = ['date', 'service', 'language', 'femaleLed', 'drone', 'sort'] as const;

/** Turns the find form into the category and district page, keeping the filters. */
export default async function FindPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const one = (key: string) => {
    const value = params[key];
    return typeof value === 'string' && value !== '' ? value : undefined;
  };
  const category = one('category');
  if (!category || !SLUG.test(category)) redirect('/');
  const district = one('district');
  const path = district && SLUG.test(district) ? `/${category}/${district}` : `/${category}`;

  const query = new URLSearchParams();
  for (const key of KEPT) {
    const value = one(key);
    if (value) query.set(key, value);
  }
  redirect(query.size > 0 ? `${path}?${query.toString()}` : path);
}
