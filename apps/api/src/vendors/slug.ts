import { randomBytes } from 'node:crypto';

/** A readable slug with a random end. A name in Sinhala or Tamil leaves only the end. */
export function vendorSlug(displayName: string): string {
  const readable = displayName
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 50);
  return `${readable || 'vendor'}-${randomBytes(4).toString('hex')}`;
}
