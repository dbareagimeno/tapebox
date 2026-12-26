import { spawn, type ChildProcess } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { ensureMusicLibrary, ensureNavidromeBinary, TOTAL_SONGS } from './navidrome-assets.ts';

const HOST = '127.0.0.1';
const NAVIDROME_PORT = 4600;
const READY_PORT = 4601;
const NAVIDROME_BASE = `http://${HOST}:${NAVIDROME_PORT}`;
const ADMIN_USER = 'admin';
const ADMIN_PASSWORD = 'password';

async function waitFor<T>(
  label: string,
  timeoutMs: number,
  isAborted: () => boolean,
  probe: () => Promise<T | null>,
): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (isAborted()) throw new Error(`Navidrome exited before ${label} completed.`);
    const result = await probe();
    if (result !== null) return result;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`Timed out after ${timeoutMs}ms waiting for ${label}.`);
}

async function loginAdmin(isAborted: () => boolean): Promise<string> {
  return waitFor('admin login', 30_000, isAborted, async () => {
    try {
      const res = await fetch(`${NAVIDROME_BASE}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: ADMIN_USER, password: ADMIN_PASSWORD }),
      });
      if (!res.ok) return null;
      const payload = (await res.json()) as { token?: unknown };
      return typeof payload.token === 'string' && payload.token.length > 0 ? payload.token : null;
    } catch {
      return null;
    }
  });
}

async function createNonAdminUser(token: string): Promise<void> {
  const res = await fetch(`${NAVIDROME_BASE}/api/user`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-nd-authorization': `Bearer ${token}` },
    body: JSON.stringify({ userName: 'bob', name: 'Bob', password: 'password', isAdmin: false }),
  });
  if (!res.ok) throw new Error(`Failed to create user bob: HTTP ${res.status} ${await res.text()}`);
}

async function waitForLibraryIndexed(token: string, isAborted: () => boolean): Promise<void> {
  await waitFor(`${TOTAL_SONGS} songs indexed`, 30_000, isAborted, async () => {
    try {
      const res = await fetch(`${NAVIDROME_BASE}/api/song?_start=0&_end=50`, {
        headers: { 'x-nd-authorization': `Bearer ${token}` },
      });
      if (!res.ok) return null;
      const songs = (await res.json()) as unknown;
      return Array.isArray(songs) && songs.length >= TOTAL_SONGS ? true : null;
    } catch {
      return null;
    }
  });
}

async function stopChild(child: ChildProcess): Promise<void> {
  if (child.exitCode !== null || child.signalCode !== null) return;
  await new Promise<void>((resolve) => {
    const forceTimer = setTimeout(() => {
      if (child.exitCode === null && child.signalCode === null) child.kill('SIGKILL');
    }, 3_000);
    child.once('exit', () => {
      clearTimeout(forceTimer);
      resolve();
    });
    child.kill('SIGTERM');
  });
}

async function main(): Promise<void> {
  const [navidromeBin, musicDir] = await Promise.all([
    ensureNavidromeBinary(),
    ensureMusicLibrary(),
  ]);
  const dataDir = await mkdtemp(path.join(os.tmpdir(), 'tapebox-navidrome-'));
  let exited = false;
  let shuttingDown = false;
  let readyServer: Server | null = null;

  const child = spawn(navidromeBin, [], {
    stdio: 'inherit',
    env: {
      ...process.env,
      ND_DEVAUTOCREATEADMINPASSWORD: ADMIN_PASSWORD,
      ND_PORT: String(NAVIDROME_PORT),
      ND_ADDRESS: HOST,
      ND_MUSICFOLDER: musicDir,
      ND_DATAFOLDER: dataDir,
      ND_TRANSCODINGCACHESIZE: '100MB',
      ND_ENABLEINSIGHTSCOLLECTOR: 'false',
      ND_AUTHREQUESTLIMIT: '0',
      ND_LOGLEVEL: 'warn',
    },
  });

  const cleanup = async (exitCode: number): Promise<void> => {
    if (shuttingDown) return;
    shuttingDown = true;
    if (readyServer) {
      const serverToClose = readyServer;
      await new Promise<void>((resolve) => {
        serverToClose.close(() => resolve());
        serverToClose.closeAllConnections();
      });
    }
    await stopChild(child);
    await rm(dataDir, { recursive: true, force: true });
    process.exit(exitCode);
  };

  child.once('exit', (code: number | null, signal: string | null) => {
    exited = true;
    if (!shuttingDown) {
      console.error(`Navidrome exited unexpectedly (code=${code}, signal=${signal}).`);
      void cleanup(1);
    }
  });
  process.once('SIGTERM', () => void cleanup(0));
  process.once('SIGINT', () => void cleanup(0));

  try {
    const token = await loginAdmin(() => exited);
    await createNonAdminUser(token);
    await waitForLibraryIndexed(token, () => exited);
    readyServer = createServer((_req: IncomingMessage, res: ServerResponse) => {
      res.writeHead(200, { 'Content-Type': 'text/plain' });
      res.end('ok\n');
    });
    await new Promise<void>((resolve, reject) => {
      readyServer?.once('error', reject);
      readyServer?.listen(READY_PORT, HOST, () => resolve());
    });
  } catch (err) {
    console.error(err);
    await cleanup(1);
  }
}

void main();
