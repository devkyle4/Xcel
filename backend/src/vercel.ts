// Vercel serverless entry. Bundled by scripts/build-vercel.mjs into a single function
// that answers /api/* and, for search engines and link previews, every page request.
// getRequestListener adapts the Hono fetch handler to Node's (req, res) signature.
import { getRequestListener } from '@hono/node-server';
import { readFile } from 'node:fs/promises';
import { createApp } from './app';
import { toApiUrl } from './modules/seo';

// The built frontend index.html, copied next to this bundle at build time.
let shell: Promise<string> | undefined;
const getShell = () => (shell ??= readFile(new URL('./shell.html', import.meta.url), 'utf8'));

const app = createApp({ getShell });

export default getRequestListener((req) => {
  const url = new URL(req.url);
  const mapped = toApiUrl(url);
  return app.fetch(mapped === url ? req : new Request(mapped, req));
});
