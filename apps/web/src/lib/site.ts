/** Where the public site lives, for absolute links in metadata and the sitemap. */
export function siteOrigin(): URL {
  return new URL(process.env.NEXTAUTH_URL ?? 'http://localhost:3000');
}
