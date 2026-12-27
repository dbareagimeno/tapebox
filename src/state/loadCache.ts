import type { Session } from '../domain/types';

/** Enough for the screens one goes back and forth between. */
const MAX_ENTRIES = 80;

/** Whose data it is: someone else's is never shown. */
let owner: Session | null = null;
const entries = new Map<string, unknown>();
const pending = new Map<string, Promise<unknown>>();
/** What was typed or chosen in each view, to find it the same when coming back. */
const viewMemory = new Map<string, unknown>();

/** Forgets everything, as when signing in or out. */
export function clearLoadCache(): void {
  owner = null;
  entries.clear();
  pending.clear();
  viewMemory.clear();
}

export const recall = (key: string): unknown => viewMemory.get(key);

export function remember(key: string, value: unknown): void {
  viewMemory.set(key, value);
}

export function readCache(session: Session | null, key: string): unknown {
  return session && session === owner ? entries.get(key) : undefined;
}

function writeCache(session: Session, key: string, data: unknown): void {
  owner ??= session;
  if (owner !== session) return;
  entries.delete(key); // the most recent goes last
  entries.set(key, data);
  if (entries.size > MAX_ENTRIES) {
    const [oldest] = entries.keys();
    if (oldest !== undefined) entries.delete(oldest);
  }
}

/** Forgets what starts with the prefix, including what is on its way. */
export function dropCache(prefix: string): void {
  for (const key of entries.keys()) if (key.startsWith(prefix)) entries.delete(key);
  for (const key of pending.keys()) if (key.startsWith(prefix)) pending.delete(key);
}

/**
 * Loads and remembers; whoever asks for the same while it loads gets the same
 * answer. With `keep`, what was loaded before is good enough.
 */
export function loadCached<T>(
  session: Session,
  key: string,
  load: (session: Session) => Promise<T>,
  keep = false,
): Promise<T> {
  const known = keep ? readCache(session, key) : undefined;
  if (known !== undefined) return Promise.resolve(known as T);
  // What is on its way is always for the current session: signing in or out drops it
  const loading = pending.get(key);
  if (loading) return loading as Promise<T>;
  const promise: Promise<T> = load(session)
    .then((data) => {
      // Not if it was dropped meanwhile: it may be out of date
      if (pending.get(key) === promise) writeCache(session, key, data);
      return data;
    })
    .finally(() => {
      if (pending.get(key) === promise) pending.delete(key);
    });
  pending.set(key, promise);
  return promise;
}
