# Deploying Bizame to Vercel and Neon

Bizame deploys as one Vercel project:

- the React frontend is served as static files;
- the whole backend (`backend/src/vercel.ts`) is bundled into one Node serverless
  function that answers `/api/*`;
- the database is a Neon Postgres project.

`pnpm run build:vercel` (run by Vercel, see `vercel.json`) writes
`.vercel/output` using the Build Output API. Routing, security headers and caching
are set in `scripts/build-vercel.mjs`. There is nothing to configure for them in
the Vercel dashboard.

## What you need

- The Neon project (already created).
- A Vercel account connected to the Git host where this repo lives.
- A Cloudflare account for Turnstile (the CAPTCHA on the mentor request form).
- A Resend account with a verified sending domain (for mentor request emails).
- Node 22+ and pnpm installed locally (to run migrations and seeds).

## 1. Neon: get the connection strings

In the Neon console, open the project and click **Connect**. Copy two strings
for the `main` branch and the default database:

| Variable                | Neon setting                                        | Used by                         |
| ----------------------- | --------------------------------------------------- | ------------------------------- |
| `DATABASE_URL`          | **Connection pooling ON** (host contains `-pooler`) | The running app (Vercel)        |
| `DATABASE_URL_UNPOOLED` | **Connection pooling OFF**                          | Migrations (`drizzle-kit`) only |

Both must end in `?sslmode=require`. Pick a Neon region close to the Vercel
function region (see step 4). For users in Ghana, a European region such as
Frankfurt (`aws-eu-central-1`) is usually closest.

The app already handles Neon's pooler: it disables prepared statements and uses
one connection per function instance (`backend/src/db/client.ts`).

## 2. Create the schema and seed data

Run these from your machine. Keep the production values in `.env.production` at the
repository root. `.gitignore` excludes it, so it never ends up in git, and the
values stay out of your shell history:

```bash
# .env.production (git-ignored; never commit this file)
DATABASE_URL='postgresql://…-pooler…/neondb?sslmode=require'
DATABASE_URL_UNPOOLED='postgresql://…/neondb?sslmode=require'
APP_SECRET='…'   # openssl rand -base64 48 (the same value you'll give Vercel)
```

Load it into the current shell. Values already in the environment override
`backend/.env`, so your local settings are left alone:

```bash
set -a; source .env.production; set +a
cd backend

pnpm db:migrate               # creates all tables, triggers and the pg_trgm extension
pnpm db:seed                  # subjects, grade ordering, settings (required)
pnpm db:seed:directory        # GTEC-accredited universities (no programmes)
pnpm db:seed:universities     # KNUST and UG with 2026/2027 programmes and requirements
pnpm db:seed:scholarships     # researched scholarships (unverified ones stay drafts)
pnpm admin:create             # your first administrator account (prompts for details)
```

Every seed can be run again safely. Universities and scholarships that already
exist are skipped, so admin edits are kept. `db:seed` resets subjects and grades
to the seeded definitions and leaves existing settings alone.

Do **not** run `db:seed:mentors`. It loads placeholder mentors with fake email
addresses and refuses to run against a Neon database. Add real mentors in the
admin area (`/admin`) after deploying.

Close the terminal (or `unset DATABASE_URL DATABASE_URL_UNPOOLED APP_SECRET`)
when you're done.

## 3. Cloudflare Turnstile and Resend

**Turnstile:** in the Cloudflare dashboard go to **Turnstile → Add widget**. Add
your production hostname (for example `xcel.vercel.app` or your own domain).
Note the **site key** (public) and the **secret key**.

**Resend:** add and verify your sending domain (DNS records), then create an API
key with "Sending access". The sender address must be on the verified domain,
for example `Bizame <mentoring@contact.bizame.me>`.

## 4. Vercel: create the project

1. **Add New → Project**, import this repository.
2. **Framework Preset:** Other. Leave **Root Directory** as the repo root. Build
   and install commands come from `vercel.json`, so don't override them.
3. **Settings → General → Node.js Version:** 22.x or later.
4. **Settings → Functions → Function Region:** the same area as the Neon region
   (for example Frankfurt `fra1` with Neon `aws-eu-central-1`).
5. Add the environment variables below, then deploy.

### Environment variables

Set these in **Settings → Environment Variables**:

| Name                           | Value                                  | Environments |
| ------------------------------ | -------------------------------------- | ------------ |
| `DATABASE_URL`                 | Neon **pooled** connection string      | Production   |
| `APP_SECRET`                   | `openssl rand -base64 48`              | Production   |
| `TURNSTILE_SECRET_KEY`         | Turnstile secret key                   | Production   |
| `VITE_TURNSTILE_SITE_KEY`      | Turnstile site key                     | Production   |
| `RESEND_API_KEY`               | Resend API key                         | Production   |
| `MAIL_FROM`                    | `Bizame <mentoring@contact.bizame.me>` | Production   |
| `ENABLE_EXPERIMENTAL_COREPACK` | `1`                                    | All          |

Notes:

- `ENABLE_EXPERIMENTAL_COREPACK=1` makes Vercel use the pnpm version pinned in
  `package.json` (`packageManager`), not its own default.
- `VITE_TURNSTILE_SITE_KEY` is built into the frontend at build time, so redeploy
  after changing it. The build warns if it is missing.
- Only `DATABASE_URL` and `APP_SECRET` are needed for the site to run. Until
  `TURNSTILE_SECRET_KEY`, `RESEND_API_KEY` and `MAIL_FROM` are all set, the mentor
  request form shows "Mentor requests aren't available right now". It never falls
  back to the test CAPTCHA or a fake outbox in production (`backend/src/env.ts`).
- `DATABASE_URL_UNPOOLED` is not needed on Vercel. Migrations run from your
  machine (step 2).
- Do not set `NODE_ENV` yourself. Vercel sets it.

### Preview deployments (optional)

Preview deployments get no variables from the table above unless you add them.
To use previews safely, create a separate Neon **branch** (for example
`preview`), run migrations against it, and set the variables for the Preview
environment with that branch's connection string and a different `APP_SECRET`.
Never point previews at the production branch. You can also use Neon's Vercel
integration, which creates a database branch for each preview automatically.

## 5. Check the deployment

1. `https://<your-domain>/api/health` returns
   `{"status":"ok","database":"ok"}`. A `503` with `"database":"unreachable"`
   means `DATABASE_URL` is wrong or the Neon compute is suspended and failed to
   wake.
2. The homepage loads. Universities and Scholarships list the seeded data.
3. **Check Eligibility:** enter results and confirm programmes are evaluated.
4. Sign in at `/admin` with the account from step 2, add a real mentor, publish
   them, then send yourself a test request from their profile. The email should
   arrive with your address as reply-to.
5. Check that response headers include `Content-Security-Policy` and
   `Strict-Transport-Security` (browser devtools → Network).

## Custom domain

In **Settings → Domains**, add the domain and create the DNS records Vercel
shows. Then add the domain to the Turnstile widget's hostnames. The admin
session cookie is host-only (`__Host-` prefix), so admins sign in again on the
new domain.

## Deploying changes

- **Code:** push to the production branch and Vercel deploys automatically.
- **Schema changes:** run `pnpm db:generate` locally, commit the new migration
  in `backend/drizzle/`, then run `pnpm db:migrate` against Neon (step 2) **before**
  pushing code that depends on it. Migrations should be additive (new tables or
  columns), so the running version keeps working while the new one is deployed.
- **Backups:** Neon keeps a history window for point-in-time restore. Before a
  risky migration, create a Neon branch from `main` as a snapshot.

## Troubleshooting

| Symptom                                             | Likely cause                                                                                                                                               |
| --------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Every `/api` request returns 500 right after deploy | `DATABASE_URL` or `APP_SECRET` is missing or invalid (`/api/health` then reports the database as unreachable). See the function logs in Vercel (**Logs**). |
| `prepared statement … does not exist`               | Old code with prepared statements on the pooled URL. Current code sets `prepare: false`.                                                                   |
| `drizzle-kit migrate` hangs or errors on Neon       | `DATABASE_URL_UNPOOLED` is pointing at the `-pooler` host. Use the direct one.                                                                             |
| Mentor form always says verification failed         | Site key and secret key are from different widgets, or the hostname isn't on the widget.                                                                   |
| Mentor emails not arriving                          | `MAIL_FROM` isn't on a domain verified in Resend. Check the Resend dashboard logs.                                                                         |
| Build fails at `pnpm install`                       | `ENABLE_EXPERIMENTAL_COREPACK=1` is missing, so the wrong pnpm version is used.                                                                            |
