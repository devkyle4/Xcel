/**
 * Mentor photos dropped into `src/assets/mentors/<slug>/`.
 *
 * Vite picks these up at build time and hot-reloads in development when an image
 * is added, removed or replaced, so no code change is needed. Any supported image
 * file name works; the first alphabetically wins if a folder has more than one.
 */
const LOCAL_PHOTOS = buildMentorPhotoMap(
  import.meta.glob('../assets/mentors/*/*.{jpg,jpeg,png,webp,avif,gif,svg}', {
    eager: true,
    query: '?url',
    import: 'default',
  }) as Record<string, string>,
);

const IMAGE_FILE = /\.(?:jpe?g|png|webp|avif|gif|svg)$/i;

/** Groups Vite's glob result by mentor slug, keeping the first path per folder. */
export function buildMentorPhotoMap(files: Record<string, string>): Record<string, string> {
  const bySlug: Record<string, string> = {};
  const paths = Object.keys(files)
    .filter((path) => IMAGE_FILE.test(path))
    .sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase()));
  for (const path of paths) {
    const slug = /^\.\.\/assets\/mentors\/([^/]+)\//.exec(path)?.[1];
    if (slug && !bySlug[slug]) bySlug[slug] = files[path]!;
  }
  return bySlug;
}

/**
 * The photo to show for a mentor. A photo URL set in the admin area wins;
 * otherwise use the image dropped into the mentor's folder, if there is one.
 */
export function mentorPhotoUrl(slug: string, photoUrl: string | null): string | null {
  return photoUrl || LOCAL_PHOTOS[slug] || null;
}
