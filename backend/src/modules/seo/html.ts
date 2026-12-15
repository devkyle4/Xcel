// Turns page metadata into the HTML that search engines and link previews read.
// Everything shown here comes from admin-entered data, so all text is escaped.
import { BRAND } from '@xcel/shared';

export interface PageMeta {
  /** Full <title>, e.g. "Scholarships in Ghana – Bizame". */
  title: string;
  description: string;
  /** Canonical path on the site, e.g. "/scholarships/mastercard-foundation". */
  path: string;
  /** Pages that should not appear in search results (e.g. personal results). */
  noindex?: boolean;
  /** HTTP status; 404 for records that do not exist or are not published. */
  status?: number;
  /** schema.org objects, written as JSON-LD. */
  structuredData?: object[];
  /** Plain HTML of the page's main content, shown until the app takes over. */
  body?: string;
}

const ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

export const escapeHtml = (text: string) => text.replace(/[&<>"']/g, (c) => ESCAPES[c]!);

/** Template tag that escapes every interpolated value unless it is already Html. */
export class Html {
  constructor(readonly value: string) {}
  toString() {
    return this.value;
  }
}

type Part = string | number | Html | null | undefined | false | Part[];

const renderPart = (part: Part): string => {
  if (part === null || part === undefined || part === false) return '';
  if (Array.isArray(part)) return part.map(renderPart).join('');
  if (part instanceof Html) return part.value;
  return escapeHtml(String(part));
};

export function html(strings: TemplateStringsArray, ...values: Part[]): Html {
  return new Html(
    strings.reduce((out, s, i) => out + s + (i < values.length ? renderPart(values[i]!) : ''), ''),
  );
}

/** An absolute http(s) URL, or null for anything else (javascript:, data:, garbage). */
export function safeUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url, BRAND.url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.href : null;
  } catch {
    return null;
  }
}

export const absoluteUrl = (path: string) => new URL(path, BRAND.url).href;

/** Shortens text to a search-result-sized description, cutting at a word boundary. */
export function summarise(text: string, max = 160): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).replace(/[\s,.;:–-]+$/, '')}…`;
}

/** JSON-LD script; "<" is escaped so data can never close the script element. */
const jsonLd = (data: object) =>
  `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`;

export const OG_IMAGE = { path: '/og-image.png', width: 1200, height: 630 };

function headTags(meta: PageMeta): string {
  const canonical = absoluteUrl(meta.path);
  const image = absoluteUrl(OG_IMAGE.path);
  return [
    html`<title data-seo>${meta.title}</title>`,
    html`<meta name="description" content="${meta.description}" />`,
    html`<link rel="canonical" href="${canonical}" />`,
    meta.noindex && html`<meta name="robots" content="noindex" />`,
    html`<meta property="og:type" content="website" />`,
    html`<meta property="og:site_name" content="${BRAND.name}" />`,
    html`<meta property="og:locale" content="en_GH" />`,
    html`<meta property="og:title" content="${meta.title}" />`,
    html`<meta property="og:description" content="${meta.description}" />`,
    html`<meta property="og:url" content="${canonical}" />`,
    html`<meta property="og:image" content="${image}" />`,
    html`<meta property="og:image:width" content="${OG_IMAGE.width}" />`,
    html`<meta property="og:image:height" content="${OG_IMAGE.height}" />`,
    html`<meta name="twitter:card" content="summary_large_image" />`,
    html`<meta name="twitter:title" content="${meta.title}" />`,
    html`<meta name="twitter:description" content="${meta.description}" />`,
    html`<meta name="twitter:image" content="${image}" />`,
    ...(meta.structuredData ?? []).map(jsonLd),
  ]
    .filter(Boolean)
    .join('\n    ');
}

const HEAD_MARKERS = /<!--seo-->[\s\S]*?<!--\/seo-->/;
const ROOT = /<div id="root">\s*<\/div>/;

/**
 * Fills the built index.html with the page's tags and content. The app replaces
 * the content when it starts, so visitors see the normal page.
 */
export function renderPage(shell: string, meta: PageMeta): string {
  const tags = headTags(meta);
  const withHead = HEAD_MARKERS.test(shell)
    ? shell.replace(HEAD_MARKERS, () => `<!--seo-->\n    ${tags}\n    <!--/seo-->`)
    : shell.replace('</head>', () => `    ${tags}\n  </head>`);
  if (!meta.body) return withHead;
  return withHead.replace(
    ROOT,
    () => `<div id="root"><div class="seo-static">${meta.body}</div></div>`,
  );
}
