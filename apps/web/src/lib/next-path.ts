/** A path on this site to return to after signing in, or null for anything else. */
export function safeNextPath(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  // One leading slash only: "//host" and "/\host" would leave the site.
  return /^\/(?![/\\])/.test(value) ? value : null;
}
