// Server-rendered page tags for search engines and link previews.
//
// The frontend is a single-page app: without this, every page would reach
// Google, WhatsApp and Facebook as the same empty shell. Page requests are
// routed here (see scripts/build-vercel.mjs); the built index.html is returned
// with that page's title, description, canonical URL, preview tags,
// structured data and plain content. The app then starts as usual.
import { BRAND } from '@xcel/shared';
import { Hono } from 'hono';
import { absoluteUrl, escapeHtml, renderPage } from './html';
import { type ApiGet, pageFor, sitemapPaths } from './pages';

/** Used when no built index.html is available (local development and tests). */
export const FALLBACK_SHELL = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <!--seo--><!--/seo-->
  </head>
  <body>
    <div id="root"></div>
  </body>
</html>`;

/** Edge-cached for 10 minutes, then refreshed in the background; browsers always revalidate. */
const PAGE_CACHE = 'public, max-age=0, s-maxage=600, stale-while-revalidate=86400';

const isPath = (p: string | undefined): p is string =>
  !!p && p.startsWith('/') && !p.startsWith('//') && p.length <= 300;

export function seoRoutes(deps: { get: ApiGet; shell: () => Promise<string> }) {
  return new Hono()
    .get('/page', async (c) => {
      const path = c.req.query('path');
      if (!isPath(path)) return c.text('Bad request', 400);
      if (path === '/programmes' || path === '/programmes/') {
        return c.redirect('/universities', 301);
      }
      const shell = await deps.shell().catch(() => FALLBACK_SHELL);
      try {
        const meta = await pageFor(path, deps.get);
        c.header(
          'Cache-Control',
          meta.status === 404 ? 'public, max-age=0, s-maxage=60' : PAGE_CACHE,
        );
        if (meta.noindex) c.header('X-Robots-Tag', 'noindex');
        return c.html(renderPage(shell, meta), (meta.status ?? 200) as 200 | 404);
      } catch {
        // Never let page tags break the site: serve the plain app shell instead.
        c.header('Cache-Control', 'public, max-age=0, s-maxage=30');
        return c.html(shell);
      }
    })
    .get('/sitemap.xml', async (c) => {
      const paths = await sitemapPaths(deps.get);
      const urls = paths.map((p) => `  <url><loc>${escapeHtml(absoluteUrl(p))}</loc></url>`);
      c.header('Content-Type', 'application/xml; charset=utf-8');
      c.header('Cache-Control', 'public, max-age=0, s-maxage=3600, stale-while-revalidate=86400');
      return c.body(
        `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`,
      );
    })
    .get('/robots.txt', (c) => {
      c.header('Cache-Control', 'public, max-age=3600');
      return c.text(
        [
          'User-agent: *',
          'Disallow: /admin',
          'Disallow: /api/',
          `Disallow: /check-eligibility/results`,
          '',
          `Sitemap: ${BRAND.url}/sitemap.xml`,
          '',
        ].join('\n'),
      );
    });
}

/**
 * Maps a public request to the app's API routes: /sitemap.xml and /robots.txt
 * to their handlers, and any other non-API path to the page renderer.
 */
export function toApiUrl(url: URL): URL {
  if (url.pathname === '/api' || url.pathname.startsWith('/api/')) return url;
  const mapped = new URL(url);
  mapped.search = '';
  if (url.pathname === '/sitemap.xml' || url.pathname === '/robots.txt') {
    mapped.pathname = `/api/seo${url.pathname}`;
  } else {
    mapped.pathname = '/api/seo/page';
    mapped.searchParams.set('path', url.pathname);
  }
  return mapped;
}
