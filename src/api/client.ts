import type { Session } from '../domain/types';

const CLIENT_NAME = 'tapebox';
const API_VERSION = '1.16.1';

type ParamValue = string | number | boolean;
export type Params = Record<string, ParamValue | ParamValue[] | undefined>;

interface Envelope {
  'subsonic-response'?: {
    status: 'ok' | 'failed';
    error?: { code: number; message: string };
  };
}

const UNAUTHORIZED = 40;

class SubsonicError extends Error {
  readonly code: number | undefined;
  constructor(message: string, code?: number) {
    super(message);
    this.name = 'SubsonicError';
    this.code = code;
  }

  get isUnauthorized(): boolean {
    return this.code === UNAUTHORIZED;
  }
}

function buildParams(session: Session, extra: Params): URLSearchParams {
  const params = new URLSearchParams({
    u: session.username,
    t: session.subsonicToken,
    s: session.subsonicSalt,
    v: API_VERSION,
    c: CLIENT_NAME,
    f: 'json',
  });
  for (const [key, value] of Object.entries(extra)) {
    for (const item of [value].flat()) {
      if (item !== undefined) params.append(key, String(item));
    }
  }
  return params;
}

export function buildUrl(session: Session, endpoint: string, extra: Params = {}): string {
  return `/rest/${endpoint}.view?${buildParams(session, extra).toString()}`;
}

async function parse<T>(endpoint: string, res: Response): Promise<T> {
  if (res.status === 401 || res.status === 403) {
    throw new SubsonicError('Sesión caducada o sin permiso.', UNAUTHORIZED);
  }
  if (!res.ok) throw new SubsonicError(`Error HTTP ${res.status} en ${endpoint}`);
  const body = ((await res.json()) as Envelope)['subsonic-response'];
  if (body?.status !== 'ok') {
    throw new SubsonicError(
      body?.error?.message ?? `Error de API en ${endpoint}`,
      body?.error?.code,
    );
  }
  return body as T;
}

/** Reads data. */
export async function query<T>(
  session: Session,
  endpoint: string,
  extra: Params = {},
  signal?: AbortSignal,
): Promise<T> {
  const init: RequestInit = { credentials: 'same-origin', ...(signal && { signal }) };
  return parse<T>(endpoint, await fetch(buildUrl(session, endpoint, extra), init));
}

/**
 * Changes data. The parameters travel in the body: a long list of songs does
 * not fit in a URL. `keepalive` lets it finish while the page is closing.
 */
export async function mutate<T = unknown>(
  session: Session,
  endpoint: string,
  extra: Params,
  { keepalive = false } = {},
): Promise<T> {
  const res = await fetch(`/rest/${endpoint}.view`, {
    method: 'POST',
    credentials: 'same-origin',
    body: buildParams(session, extra),
    keepalive,
  });
  return parse<T>(endpoint, res);
}

export async function ping(session: Session): Promise<boolean> {
  try {
    await query(session, 'ping');
    return true;
  } catch (err) {
    if (err instanceof SubsonicError && err.isUnauthorized) return false;
    throw err;
  }
}
