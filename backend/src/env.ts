import { z } from 'zod';

/** Cloudflare's documented test secret: always passes. Only allowed outside production. */
export const TURNSTILE_TEST_SECRET = '1x0000000000000000000000000000000AA';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  DATABASE_URL: z.url(),
  /** Secret for HMAC-keyed rate limiting. Generate with: openssl rand -base64 48 */
  APP_SECRET: z.string().min(32, 'APP_SECRET must be at least 32 characters'),
  /** Cloudflare Turnstile secret for the mentor request form. */
  TURNSTILE_SECRET_KEY: z.string().min(1).optional(),
  /** Resend API key. Without it, emails go to an in-memory outbox (development only). */
  RESEND_API_KEY: z.string().min(1).optional(),
  /** Sender for mentor emails, e.g. "Bizame <mentoring@contact.bizame.me>" on a domain verified with Resend. */
  MAIL_FROM: z.string().min(3).optional(),
});

export type Env = z.infer<typeof envSchema>;

/**
 * Mentor session requests need Turnstile and Resend. In production, without them
 * the request endpoint answers 503 rather than falling back to the test CAPTCHA
 * secret (which accepts everything) or the in-memory outbox (which would tell the
 * student a message was sent when it was not). The rest of the site still works.
 */
export function mentorRequestsAvailable(env: Env = getEnv()): boolean {
  if (env.NODE_ENV !== 'production') return true;
  return Boolean(env.TURNSTILE_SECRET_KEY && env.RESEND_API_KEY && env.MAIL_FROM);
}

let cached: Env | undefined;

export function getEnv(): Env {
  cached ??= envSchema.parse(process.env);
  return cached;
}
