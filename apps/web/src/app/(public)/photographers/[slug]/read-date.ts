import { IsoDate } from '@pbm/shared';
import { checkDate } from '@/lib/api';

/** Checks the ?date in the address, when it holds a real date. */
export async function readDateCheck(
  slug: string,
  searchParams: Promise<Record<string, string | string[] | undefined>>,
) {
  const date = IsoDate.safeParse((await searchParams).date);
  return date.success ? checkDate(slug, date.data) : null;
}
