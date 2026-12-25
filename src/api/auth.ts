import type { Session } from '../types';

const STORAGE_KEY = 'tapebox.session';

interface NavidromeAuthPayload {
  username?: string;
  name?: string;
  token?: string;
  subsonicSalt?: string;
  subsonicToken?: string;
  isAdmin?: boolean;
}

declare global {
  interface Window {
    __APP_CONFIG__?: {
      username?: string;
      name?: string;
      token?: string;
      subsonicSalt?: string;
      subsonicToken?: string;
      isAdmin?: boolean;
      [key: string]: unknown;
    };
  }
}

function toSession(
  data: NavidromeAuthPayload,
  mode: 'sso' | 'password',
): Session | null {
  if (!data.username || !data.subsonicSalt || !data.subsonicToken) return null;
  return {
    username: data.username,
    name: data.name || data.username,
    token: data.token,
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

export async function trySsoSession(): Promise<Session | null> {
  // 1. Check reverse-proxy SSO session endpoint when available
  try {
    const res = await fetch('/sso/session', {
      credentials: 'same-origin',
      headers: { Accept: 'application/json' },
      cache: 'no-store',
    });
    if (res.ok) {
      const data = (await res.json()) as NavidromeAuthPayload;
      const session = toSession(data, 'sso');
      if (session) return session;
    }
  } catch {
    // Not running behind an SSO proxy or offline
  }

  // 2. Fallback: injected window.__APP_CONFIG__ if served through Navidrome
  if (window.__APP_CONFIG__) {
    const session = toSession(window.__APP_CONFIG__, 'sso');
    if (session) return session;
  }

  return null;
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
