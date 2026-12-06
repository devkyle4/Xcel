import { afterEach, describe, expect, it, vi } from 'vitest';
import { type Env, mentorRequestsAvailable } from './env';

const base: Env = {
  NODE_ENV: 'production',
  DATABASE_URL: 'postgres://user:pass@example.com/db',
  APP_SECRET: 'x'.repeat(48),
};
const configured = {
  TURNSTILE_SECRET_KEY: 'turnstile-secret',
  RESEND_API_KEY: 're_key',
  MAIL_FROM: 'Bizame <mentoring@example.com>',
};

describe('mentorRequestsAvailable', () => {
  it('is available in production once Turnstile and Resend are configured', () => {
    expect(mentorRequestsAvailable({ ...base, ...configured })).toBe(true);
  });

  it.each(Object.keys(configured))('is unavailable in production without %s', (key) => {
    const env = { ...base, ...configured, [key]: undefined };
    expect(mentorRequestsAvailable(env)).toBe(false);
  });

  it('is always available outside production (test key and in-memory outbox)', () => {
    expect(mentorRequestsAvailable({ ...base, NODE_ENV: 'development' })).toBe(true);
    expect(mentorRequestsAvailable({ ...base, NODE_ENV: 'test' })).toBe(true);
  });
});

describe('production fallbacks', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  async function loadWithProductionEnv() {
    vi.resetModules();
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('DATABASE_URL', base.DATABASE_URL);
    vi.stubEnv('APP_SECRET', base.APP_SECRET);
    for (const key of Object.keys(configured)) vi.stubEnv(key, undefined);
    return {
      mailer: await import('./lib/mailer'),
      captcha: await import('./lib/captcha'),
    };
  }

  it('never uses the in-memory outbox in production', async () => {
    const { mailer } = await loadWithProductionEnv();
    expect(() => mailer.getMailer()).toThrow(/RESEND_API_KEY/);
  });

  it('never uses the always-pass test CAPTCHA secret in production', async () => {
    const { captcha } = await loadWithProductionEnv();
    expect(() => captcha.getCaptchaVerifier()).toThrow(/TURNSTILE_SECRET_KEY/);
  });
});
