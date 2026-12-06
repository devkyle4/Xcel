import { DrizzleQueryError } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import { createApp, loggableError } from './app';

describe('GET /api/health', () => {
  it('reports ok when the database is reachable', async () => {
    const app = createApp({ pingDatabase: async () => true });
    const res = await app.request('/api/health');
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: 'ok', database: 'ok' });
  });

  it('reports degraded with 503 when the database is unreachable', async () => {
    const app = createApp({ pingDatabase: async () => false });
    const res = await app.request('/api/health');
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ status: 'degraded', database: 'unreachable' });
  });
});

describe('unknown routes', () => {
  it('returns a JSON 404', async () => {
    const app = createApp({ pingDatabase: async () => true });
    const res = await app.request('/api/nope');
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: 'Not found' });
  });
});

describe('mentor requests without Turnstile and Resend configured', () => {
  it('answers 503 before touching the database or the request body', async () => {
    const app = createApp({
      mentorRequestsAvailable: () => false,
      getDatabase: () => {
        throw new Error('the database must not be used');
      },
    });
    const res = await app.request('/api/mentors/ama-mensah/request', { method: 'POST' });
    expect(res.status).toBe(503);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(await res.json()).toEqual({
      error: 'Mentor requests aren’t available right now. Please try again later.',
    });
  });
});

describe('error logging', () => {
  it('never logs SQL parameters from failed queries', () => {
    const cause = new Error('duplicate key value violates unique constraint');
    const failed = new DrizzleQueryError(
      'insert into mentors values ($1)',
      ['private@example.com'],
      cause,
    );
    expect(failed.message).toContain('private@example.com');
    const logged = loggableError(failed);
    expect(logged).toBe(cause);
    expect(String(logged)).not.toContain('private@example.com');
  });
});
