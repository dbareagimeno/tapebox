import type { Session } from '../types';

const STORAGE_KEY = 'tapebox.session';

interface NavidromeAuthPayload {
  username?: string;
  name?: string;
  subsonicSalt?: string;
  subsonicToken?: string;
  isAdmin?: boolean;
}

function toSession(
  data: NavidromeAuthPayload,
  mode: 'sso' | 'password',
): Session | null {
  if (!data.username || !data.subsonicSalt || !data.subsonicToken) return null;
  return {
    username: data.username,
    name: data.name || data.username,
    subsonicSalt: data.subsonicSalt,
    subsonicToken: data.subsonicToken,
    isAdmin: Boolean(data.isAdmin),
    mode,
  };
}

export function loadSavedSession(): Session | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Session;
    if (!parsed.username || !parsed.subsonicSalt || !parsed.subsonicToken) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveSession(session: Session): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
  } catch {
    // Ignore storage quota errors (e.g. private browsing)
  }
}

export function clearSession(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}

/**
 * Asks an optional reverse proxy for a ready-made session.
 * Returns null when there is no SSO in front (404, or HTML from a redirect or
 * SPA fallback) and throws when the server cannot be reached, so the caller
 * does not ask SSO users for a password they do not have.
 */
export async function getSsoSession(): Promise<Session | null> {
  const res = await fetch('/sso/session', {
    credentials: 'same-origin',
    headers: { Accept: 'application/json' },
    cache: 'no-store',
  });
  if (res.status >= 500) throw new Error(`SSO no disponible (HTTP ${res.status}).`);
  if (!res.ok || !res.headers.get('content-type')?.includes('application/json')) return null;
  return toSession((await res.json()) as NavidromeAuthPayload, 'sso');
}

export async function loginWithPassword(
  username: string,
  password: string,
): Promise<Session> {
  const res = await fetch('/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: username.trim(), password }),
  });

  if (res.status === 401 || res.status === 403) {
    throw new Error('Usuario o contraseña incorrectos.');
  }
  if (!res.ok) {
    throw new Error(`No se pudo iniciar sesión (HTTP ${res.status}).`);
  }

  const data = (await res.json()) as NavidromeAuthPayload;
  const session = toSession(data, 'password');
  if (!session) {
    throw new Error('El servidor no devolvió credenciales Subsonic válidas.');
  }
  saveSession(session);
  return session;
}
