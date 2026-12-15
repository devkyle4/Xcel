/** Platform name and copy used across the site and in server-rendered page tags. Change them here only. */
export const BRAND = {
  name: 'Bizame',
  tagline: 'Find university programmes and scholarships in Ghana that match your WASSCE results.',
  /** Canonical address: search engines are told this is the site's one true URL. */
  url: 'https://www.bizame.me',
} as const;

/** "Programmes – Bizame"; the homepage title is just the name and tagline. */
export const pageTitle = (page?: string) =>
  page ? `${page} – ${BRAND.name}` : `${BRAND.name} – ${BRAND.tagline}`;
