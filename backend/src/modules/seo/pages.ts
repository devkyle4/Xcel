// Title, description, structured data and plain content for each public page.
// Data comes from the public API, so only published records are ever shown.
import {
  type AcademicCatalogue,
  BRAND,
  DEGREE_LABELS,
  type EligibilityBundle,
  formatDate,
  type GradeInfo,
  INSTITUTION_LABELS,
  type MentorDetail,
  type MentorSummary,
  type Paginated,
  type ProgrammeDetail,
  type ProgrammeSummary,
  REGION_LABELS,
  requirementOutline,
  type RequirementOutline,
  type ScholarshipDetail,
  type ScholarshipSummary,
  STUDY_LEVEL_LABELS,
  type SubjectInfo,
  type UniversityDetail,
  type UniversitySummary,
} from '@xcel/shared';
import { absoluteUrl, html, type Html, type PageMeta, safeUrl, summarise } from './html';

/** Fetches a public API path; null when it is not found (404). */
export type ApiGet = <T>(path: string) => Promise<T | null>;

const CHECK_ELIGIBILITY = '/check-eligibility';

const ADMISSION_DISCLAIMER =
  'Eligibility is based on requirements stored on this platform; final admission decisions are made by the institution.';
const SCHOLARSHIP_DISCLAIMER =
  'Meeting a scholarship’s criteria does not guarantee an award. Always confirm details on the official website.';

const title = (page: string) => `${page} – ${BRAND.name}`;

// ── Structured data ─────────────────────────────────────────────────────────

const organisation = {
  '@type': 'Organization',
  name: BRAND.name,
  url: BRAND.url,
  logo: absoluteUrl('/favicon.svg'),
};

function breadcrumbs(...items: [name: string, path: string][]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [['Home', '/'] as const, ...items].map(([name, path], i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name,
      item: absoluteUrl(path),
    })),
  };
}

const itemList = (paths: string[]) => ({
  '@context': 'https://schema.org',
  '@type': 'ItemList',
  itemListElement: paths.map((path, i) => ({
    '@type': 'ListItem',
    position: i + 1,
    url: absoluteUrl(path),
  })),
});

// ── Shared content pieces ───────────────────────────────────────────────────

const nav = (...items: [string, string][]) =>
  html`<nav aria-label="Breadcrumb">
    <a href="/">Home</a>${items.map(([name, path]) => html` › <a href="${path}">${name}</a>`)}
  </nav>`;

const facts = (rows: [string, string | null | undefined][]) => {
  const shown = rows.filter((r): r is [string, string] => Boolean(r[1]));
  return shown.length
    ? html`<dl>
        ${shown.map(
          ([k, v]) =>
            html`<dt>${k}</dt>
              <dd>${v}</dd>`,
        )}
      </dl>`
    : '';
};

const externalLink = (url: string | null, text: string) => {
  const href = safeUrl(url);
  return href ? html`<p><a href="${href}" rel="noopener nofollow">${text}</a></p>` : '';
};

const outlineHtml = (node: RequirementOutline): Html =>
  html`<li>
    ${node.text}${
      node.children.length
        ? html`<ul>
            ${node.children.map(outlineHtml)}
          </ul>`
        : ''
    }
  </li>`;

const AVAILABILITY_TEXT: Record<ScholarshipSummary['availability'], string> = {
  open: 'Open now',
  upcoming: 'Opening soon',
  closed: 'Closed',
  unknown: 'Dates not yet announced',
};

function deadline(s: ScholarshipSummary): string {
  if (s.availability === 'closed')
    return s.closesOn ? `Closed on ${formatDate(s.closesOn)}` : 'Closed';
  if (s.availability === 'upcoming' && s.opensOn) return `Opens ${formatDate(s.opensOn)}`;
  if (s.closesOn) return `Deadline ${formatDate(s.closesOn)}`;
  return AVAILABILITY_TEXT[s.availability];
}

const scholarshipItem = (s: ScholarshipSummary) =>
  html`<li>
    <a href="/scholarships/${s.slug}">${s.name}</a> — ${s.providerName}.
    ${deadline(s)}.${s.coverage ? html` ${s.coverage}` : ''}
  </li>`;

const place = (u: { town: string | null; region: UniversitySummary['region'] }) =>
  [u.town, u.region && REGION_LABELS[u.region]].filter(Boolean).join(', ');

/** Every page of a paginated list (the API allows at most 50 per page). */
async function all<T>(get: ApiGet, path: string): Promise<T[]> {
  const items: T[] = [];
  for (let page = 1; page <= 20; page++) {
    const sep = path.includes('?') ? '&' : '?';
    const res = await get<Paginated<T>>(`${path}${sep}page=${page}&pageSize=50`);
    if (!res) break;
    items.push(...res.items);
    if (items.length >= res.total || res.items.length === 0) break;
  }
  return items;
}

const enc = encodeURIComponent;

// ── Pages ───────────────────────────────────────────────────────────────────

async function home(get: ApiGet): Promise<PageMeta> {
  const open = await all<ScholarshipSummary>(get, '/api/scholarships?availability=open,upcoming');
  return {
    title: `${BRAND.name} – Scholarships, universities and programmes in Ghana for SHS graduates`,
    description:
      BRAND.tagline +
      ' Check your eligibility, see admission requirements and find scholarship deadlines.',
    path: '/',
    structuredData: [
      {
        '@context': 'https://schema.org',
        '@type': 'WebSite',
        name: BRAND.name,
        url: BRAND.url,
        description: BRAND.tagline,
        inLanguage: 'en-GH',
      },
      { '@context': 'https://schema.org', ...organisation },
    ],
    body: html`<h1>${BRAND.name}</h1>
      <p>${BRAND.tagline}</p>
      <ul>
        <li>
          <a href="${CHECK_ELIGIBILITY}"
            >Check which university programmes you qualify for with your WASSCE results</a
          >
        </li>
        <li><a href="/scholarships">Scholarships in Ghana for SHS graduates</a></li>
        <li><a href="/universities">Universities in Ghana and their admission requirements</a></li>
        <li><a href="/mentors">Find a mentor</a></li>
      </ul>
      ${
        open.length
          ? html`<h2>Scholarships open now or opening soon</h2>
              <ul>
                ${open.slice(0, 10).map(scholarshipItem)}
              </ul>`
          : ''
      }`.value,
  };
}

async function scholarships(get: ApiGet): Promise<PageMeta> {
  const list = await all<ScholarshipSummary>(get, '/api/scholarships');
  const open = list.filter((s) => s.availability === 'open' || s.availability === 'upcoming');
  const year = list.find((s) => s.academicYear)?.academicYear;
  return {
    title: title(`Scholarships in Ghana for SHS graduates${year ? ` (${year})` : ''}`),
    description: summarise(
      `${list.length} undergraduate scholarships in Ghana for SHS and WASSCE graduates${
        open.length ? `, ${open.length} open now or opening soon` : ''
      }. See who can apply, what each covers, deadlines and official application links.`,
    ),
    path: '/scholarships',
    structuredData: [
      breadcrumbs(['Scholarships', '/scholarships']),
      itemList(list.map((s) => `/scholarships/${s.slug}`)),
    ],
    body: html`${nav(['Scholarships', '/scholarships'])}
      <h1>Scholarships in Ghana</h1>
      <p>
        Undergraduate scholarships for SHS graduates in Ghana, with eligibility, what they cover,
        deadlines and official application links. ${SCHOLARSHIP_DISCLAIMER}
      </p>
      ${
        open.length
          ? html`<h2>Open now or opening soon</h2>
              <ul>
                ${open.map(scholarshipItem)}
              </ul>`
          : ''
      }
      ${
        list.length > open.length
          ? html`<h2>Other scholarships</h2>
              <ul>
                ${list.filter((s) => !open.includes(s)).map(scholarshipItem)}
              </ul>`
          : ''
      }`.value,
  };
}

async function scholarship(get: ApiGet, slug: string): Promise<PageMeta | null> {
  const s = await get<ScholarshipDetail>(`/api/scholarships/${enc(slug)}`);
  if (!s) return null;
  const path = `/scholarships/${s.slug}`;
  const named = `${s.name}${s.academicYear ? ` ${s.academicYear}` : ''}`;
  const official = safeUrl(s.officialUrl);
  return {
    title: title(`${named}: eligibility, deadline and how to apply`),
    description: summarise(
      s.description
        ? `${deadline(s)}. ${s.description}`
        : `${s.name} by ${s.providerName}. ${deadline(s)}. See who can apply, what it covers and the official application link.`,
    ),
    path,
    structuredData: [
      breadcrumbs(['Scholarships', '/scholarships'], [s.name, path]),
      {
        '@context': 'https://schema.org',
        '@type': 'MonetaryGrant',
        name: s.name,
        description: s.description ?? undefined,
        url: absoluteUrl(path),
        sameAs: official ?? undefined,
        funder: {
          '@type': 'Organization',
          name: s.providerName,
          url: safeUrl(s.providerUrl) ?? undefined,
        },
      },
    ],
    body: html`${nav(['Scholarships', '/scholarships'], [s.name, path])}
      <h1>${s.name}</h1>
      <p>
        Provided by
        ${s.providerName}${s.university ? html` at <a href="/universities/${s.university.slug}">${s.university.name}</a>` : ''}.
      </p>
      ${s.description ? html`<p>${s.description}</p>` : ''}
      ${facts([
        ['Status', deadline(s)],
        ['Academic year', s.academicYear],
        ['Opens', s.opensOn && formatDate(s.opensOn)],
        ['Closes', s.closesOn && formatDate(s.closesOn)],
        ['What it covers', s.coverage],
        ['Study level', s.studyLevels.map((l) => STUDY_LEVEL_LABELS[l]).join(', ')],
        ['Fields of study', s.fields.join(', ')],
        ['Who can apply', s.eligibilityCategories.join(', ')],
        ['Location', s.location],
      ])}
      ${
        s.requirements.length
          ? html`<h2>Requirements</h2>
              <ul>
                ${s.requirements.map((r) => html`<li>${r}</li>`)}
              </ul>`
          : ''
      }
      ${externalLink(official, 'Official scholarship page and application')}
      <p>${SCHOLARSHIP_DISCLAIMER}</p>`.value,
  };
}

async function universities(get: ApiGet): Promise<PageMeta> {
  const list = await all<UniversitySummary>(get, '/api/universities');
  return {
    title: title('Universities in Ghana: programmes and admission requirements'),
    description: summarise(
      `${list.length} accredited universities and colleges in Ghana. See their programmes, admission requirements and scholarships, and check your eligibility with your WASSCE results.`,
    ),
    path: '/universities',
    structuredData: [
      breadcrumbs(['Universities', '/universities']),
      itemList(list.map((u) => `/universities/${u.slug}`)),
    ],
    body: html`${nav(['Universities', '/universities'])}
      <h1>Universities in Ghana</h1>
      <p>
        Accredited universities and colleges in Ghana, with their programmes and admission
        requirements.
      </p>
      <ul>
        ${list.map(
          (u) =>
            html`<li>
              <a href="/universities/${u.slug}">${u.name}</a> —
              ${INSTITUTION_LABELS[u.institutionType]}${place(u) ? html`, ${place(u)}` : ''}
            </li>`,
        )}
      </ul>`.value,
  };
}

async function university(get: ApiGet, slug: string): Promise<PageMeta | null> {
  const u = await get<UniversityDetail>(`/api/universities/${enc(slug)}`);
  if (!u) return null;
  const path = `/universities/${u.slug}`;
  const short = u.shortName ? `${u.name} (${u.shortName})` : u.name;
  return {
    title: title(`${short}: programmes, admission requirements and scholarships`),
    description: summarise(
      u.description ??
        `${short}${place(u) ? ` in ${place(u)}` : ''}: ${u.programmes.length} programmes with admission requirements${
          u.scholarships.length ? ` and ${u.scholarships.length} scholarships` : ''
        }. Check your eligibility with your WASSCE results.`,
    ),
    path,
    structuredData: [
      breadcrumbs(['Universities', '/universities'], [u.name, path]),
      {
        '@context': 'https://schema.org',
        '@type': 'CollegeOrUniversity',
        name: u.name,
        alternateName: u.shortName ?? undefined,
        description: u.description ?? undefined,
        url: absoluteUrl(path),
        sameAs: safeUrl(u.websiteUrl) ?? undefined,
        address: {
          '@type': 'PostalAddress',
          addressLocality: u.town ?? undefined,
          addressRegion: u.region ? REGION_LABELS[u.region] : undefined,
          addressCountry: 'GH',
        },
      },
    ],
    body: html`${nav(['Universities', '/universities'], [u.name, path])}
      <h1>${u.name}</h1>
      <p>${INSTITUTION_LABELS[u.institutionType]}${place(u) ? html` in ${place(u)}` : ''}.</p>
      ${u.description ? html`<p>${u.description}</p>` : ''}
      ${
        u.programmes.length
          ? html`<h2>Programmes</h2>
              <ul>
                ${u.programmes.map(programmeItem)}
              </ul>`
          : ''
      }
      ${
        u.scholarships.length
          ? html`<h2>Scholarships</h2>
              <ul>
                ${u.scholarships.map(scholarshipItem)}
              </ul>`
          : ''
      }
      ${externalLink(u.admissionsUrl ?? u.websiteUrl, 'Official admissions website')}
      <p>${ADMISSION_DISCLAIMER}</p>`.value,
  };
}

const programmeItem = (p: ProgrammeSummary) =>
  html`<li>
    <a href="/programmes/${p.id}">${p.name}</a> —
    ${DEGREE_LABELS[p.degreeType]}${
      p.academicYear ? html`, requirements for ${p.academicYear}` : ''
    }
  </li>`;

async function programme(get: ApiGet, id: string): Promise<PageMeta | null> {
  const [p, subjects, grades] = await Promise.all([
    get<ProgrammeDetail>(`/api/programmes/${enc(id)}`),
    get<SubjectInfo[]>('/api/subjects'),
    get<GradeInfo[]>('/api/grades'),
  ]);
  if (!p) return null;
  const path = `/programmes/${p.id}`;
  const uni = p.university.shortName ?? p.university.name;
  const year = p.cycle?.academicYear;
  const catalogue: AcademicCatalogue = { subjects: subjects ?? [], grades: grades ?? [] };
  const outline = p.cycle && requirementOutline(p.cycle.requirements, catalogue);
  const uniPath = `/universities/${p.university.slug}`;
  return {
    title: title(`${p.name} at ${uni}: admission requirements${year ? ` ${year}` : ''}`),
    description: summarise(
      `${DEGREE_LABELS[p.degreeType]} in ${p.name} at ${p.university.name}. ${
        year
          ? `WASSCE admission requirements for the ${year} admission cycle`
          : 'Admission requirements'
      }, cut-offs and deadlines. Check if you qualify with your results.`,
    ),
    path,
    structuredData: [
      breadcrumbs(['Universities', '/universities'], [p.university.name, uniPath], [p.name, path]),
      {
        '@context': 'https://schema.org',
        '@type': 'EducationalOccupationalProgram',
        name: p.name,
        description: p.description ?? undefined,
        url: absoluteUrl(path),
        educationalCredentialAwarded: DEGREE_LABELS[p.degreeType],
        timeToComplete: p.durationYears ? `P${p.durationYears}Y` : undefined,
        applicationDeadline: p.cycle?.applicationDeadline ?? undefined,
        provider: {
          '@type': 'CollegeOrUniversity',
          name: p.university.name,
          url: absoluteUrl(uniPath),
        },
      },
    ],
    body: html`${nav(['Universities', '/universities'], [p.university.name, uniPath], [p.name, path])}
      <h1>${p.name}</h1>
      <p>
        ${DEGREE_LABELS[p.degreeType]} at
        <a href="${uniPath}">${p.university.name}</a>${p.campus ? html`, ${p.campus} campus` : ''}.
      </p>
      ${p.description ? html`<p>${p.description}</p>` : ''}
      ${facts([
        ['Faculty or school', p.facultySchool],
        ['Duration', p.durationYears ? `${p.durationYears} years` : null],
        [
          'Application deadline',
          p.cycle?.applicationDeadline && formatDate(p.cycle.applicationDeadline),
        ],
      ])}
      ${year ? html`<h2>Requirements for the ${year} admission cycle</h2>` : ''}
      ${
        outline
          ? html`<ul>
              ${outlineHtml(outline)}
            </ul>`
          : ''
      }
      <p><a href="${CHECK_ELIGIBILITY}">Check your eligibility with your WASSCE results</a></p>
      ${externalLink(p.cycle?.applicationUrl ?? null, 'Official application page')}
      <p>${ADMISSION_DISCLAIMER}</p>`.value,
  };
}

async function mentors(get: ApiGet): Promise<PageMeta> {
  const list = await all<MentorSummary>(get, '/api/mentors');
  return {
    title: title('Find a mentor'),
    description:
      'Get guidance from mentors on choosing a programme, university admissions and scholarship applications in Ghana. Mentors give guidance, not guaranteed outcomes.',
    path: '/mentors',
    structuredData: [breadcrumbs(['Find a mentor', '/mentors'])],
    body: html`<h1>Find a mentor</h1>
      <p>
        Mentors give guidance on programmes, admissions and scholarships. Mentors give guidance, not
        guaranteed admission or scholarship outcomes.
      </p>
      ${
        list.length
          ? html`<ul>
              ${list.map((m) => html`<li><a href="/mentors/${m.slug}">${m.fullName}</a>${m.headline ? html` — ${m.headline}` : ''}</li>`)}
            </ul>`
          : ''
      }`.value,
  };
}

async function mentor(get: ApiGet, slug: string): Promise<PageMeta | null> {
  const m = await get<MentorDetail>(`/api/mentors/${enc(slug)}`);
  if (!m) return null;
  const path = `/mentors/${m.slug}`;
  return {
    title: title(`${m.fullName}${m.headline ? `, ${m.headline}` : ''} – mentor`),
    description: summarise(
      m.bio ?? `Request a mentoring session with ${m.fullName} on ${BRAND.name}.`,
    ),
    path,
    structuredData: [breadcrumbs(['Find a mentor', '/mentors'], [m.fullName, path])],
    body: html`${nav(['Find a mentor', '/mentors'], [m.fullName, path])}
      <h1>${m.fullName}</h1>
      ${m.headline ? html`<p>${m.headline}</p>` : ''} ${m.bio ? html`<p>${m.bio}</p>` : ''}`.value,
  };
}

const STATIC_PAGES: Record<string, Omit<PageMeta, 'path'>> = {
  [CHECK_ELIGIBILITY]: {
    title: title('Check your eligibility with your WASSCE results'),
    description:
      'Enter your WASSCE results to see which university programmes in Ghana you appear eligible for, with a requirement-by-requirement explanation. Your results stay on your device.',
  },
  // Personal results exist only in the visitor's browser: never index this page.
  [`${CHECK_ELIGIBILITY}/results`]: {
    title: title('Your eligibility results'),
    description: 'Your eligibility results.',
    noindex: true,
  },
  '/about': {
    title: title(`About ${BRAND.name}`),
    description: `${BRAND.name} helps SHS graduates in Ghana understand which university programmes they may be eligible for, find scholarships, and get guidance from mentors.`,
  },
  '/disclaimer': {
    title: title('Disclaimer'),
    description: ADMISSION_DISCLAIMER,
  },
  '/contact': {
    title: title('Contact'),
    description: `Contact the ${BRAND.name} team or report an error in the information on the site.`,
  },
};

const notFound = (path: string): PageMeta => ({
  title: title('Page not found'),
  description: 'This page could not be found.',
  path,
  noindex: true,
  status: 404,
});

/** Metadata for any public path; unknown paths and unpublished records get a 404. */
export async function pageFor(rawPath: string, get: ApiGet): Promise<PageMeta> {
  const path = rawPath.length > 1 ? rawPath.replace(/\/+$/, '') : rawPath;
  const [, section, id, extra] = path.split('/');
  if (path === '/') return home(get);
  if (STATIC_PAGES[path]) return { ...STATIC_PAGES[path], path };
  if (extra !== undefined || !section) return notFound(path);

  const detail = (page: PageMeta | null) => page ?? notFound(path);
  switch (section) {
    case 'scholarships':
      return id ? detail(await scholarship(get, id)) : scholarships(get);
    case 'universities':
      return id ? detail(await university(get, id)) : universities(get);
    case 'programmes':
      // There is no programme list: the app sends /programmes to /universities.
      return id
        ? detail(await programme(get, id))
        : { ...(await universities(get)), noindex: true };
    case 'mentors':
      return id ? detail(await mentor(get, id)) : mentors(get);
    default:
      return notFound(path);
  }
}

/** Every public page, for sitemap.xml. */
export async function sitemapPaths(get: ApiGet): Promise<string[]> {
  const [scholarshipList, universityList, mentorList, bundle] = await Promise.all([
    all<ScholarshipSummary>(get, '/api/scholarships'),
    all<UniversitySummary>(get, '/api/universities'),
    all<MentorSummary>(get, '/api/mentors'),
    get<EligibilityBundle>('/api/eligibility/requirements'),
  ]);
  return [
    '/',
    '/scholarships',
    '/universities',
    CHECK_ELIGIBILITY,
    '/mentors',
    '/about',
    ...scholarshipList.map((s) => `/scholarships/${s.slug}`),
    ...universityList.map((u) => `/universities/${u.slug}`),
    ...(bundle?.programmes ?? []).map((p) => `/programmes/${p.id}`),
    ...mentorList.map((m) => `/mentors/${m.slug}`),
  ];
}
