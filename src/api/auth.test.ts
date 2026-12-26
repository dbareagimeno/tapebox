import { afterEach, expect, it, vi } from 'vitest';
import { getSsoSession } from './auth';

afterEach(() => vi.unstubAllGlobals());

const respondWith = (body: string, status: number, type: string) =>
  vi.stubGlobal(
    'fetch',
    async () => new Response(body, { status, headers: { 'content-type': type } }),
  );

it('uses the session of the proxy', async () => {
  respondWith(
    JSON.stringify({ username: 'alice', subsonicSalt: 's', subsonicToken: 't' }),
    200,
    'application/json; charset=utf-8',
  );
  expect(await getSsoSession()).toMatchObject({ username: 'alice', mode: 'sso' });
});

it('falls back to password login without SSO', async () => {
  respondWith('not found', 404, 'text/plain');
  expect(await getSsoSession()).toBeNull();
  respondWith('<!doctype html>', 200, 'text/html');
  expect(await getSsoSession()).toBeNull();
});

it('does not mistake an outage for "no SSO"', async () => {
  respondWith('', 502, 'text/plain');
  await expect(getSsoSession()).rejects.toThrow();
});
