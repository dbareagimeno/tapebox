import { afterEach, expect, it, vi } from 'vitest';
import type { Playlist, Session } from '../domain/types';
import { ping } from './client';
import { getAllAlbums, getArtistSongs, setStarred } from './library';
import { prepareStream, scrobble, streamUrl } from './media';
import { getRemoteQueue, saveRemoteQueue } from './playQueue';
import { addSongs, replaceSongs } from './playlists';

const SESSION: Session = {
  username: 'alice',
  name: 'Alice',
  subsonicSalt: 's',
  subsonicToken: 't',
  isAdmin: false,
  mode: 'password',
};

interface Call {
  endpoint: string;
  method: string;
  params: URLSearchParams;
}

/** Answers every request with what `reply` returns, or fails if it throws. */
function server(reply: (call: Call) => unknown = () => ({})): Call[] {
  const calls: Call[] = [];
  vi.stubGlobal('fetch', async (url: string, init: RequestInit = {}) => {
    const { pathname, searchParams } = new URL(url, 'http://localhost');
    const call = {
      endpoint: pathname.replace(/^\/rest\/|\.view$/g, ''),
      method: init.method ?? 'GET',
      params: init.body instanceof URLSearchParams ? init.body : searchParams,
    };
    calls.push(call);
    const body = reply(call);
    if (body instanceof Response) return body;
    return Response.json({ 'subsonic-response': { status: 'ok', ...(body as object) } });
  });
  return calls;
}

afterEach(() => vi.unstubAllGlobals());

const song = (id: string) => ({ id, title: id, duration: 100 });

it('sends long lists of songs in the body', async () => {
  const calls = server();
  const ids = Array.from({ length: 2000 }, (_, i) => `song-${i}`);
  await addSongs(SESSION, 'p', ids);
  expect(calls[0]).toMatchObject({ endpoint: 'updatePlaylist', method: 'POST' });
  expect(calls[0]!.params.getAll('songIdToAdd')).toEqual(ids);
});

it('empties a playlist song by song, as the server ignores an empty replacement', async () => {
  const calls = server();
  const playlist = { id: 'p', entry: [song('a'), song('b')] } as Playlist;
  await replaceSongs(SESSION, playlist, ['b', 'a']);
  await replaceSongs(SESSION, playlist, []);
  await replaceSongs(SESSION, { ...playlist, entry: [] }, []);
  expect(calls.map((c) => c.endpoint)).toEqual(['createPlaylist', 'updatePlaylist']);
  expect(calls[0]!.params.getAll('songId')).toEqual(['b', 'a']);
  expect(calls[1]!.params.getAll('songIndexToRemove')).toEqual(['0', '1']);
});

it('asks for all the albums, page by page', async () => {
  const calls = server(({ params }) => {
    const left = 700 - Number(params.get('offset'));
    const album = Array.from({ length: Math.min(500, left) }, (_, i) => ({ id: String(i) }));
    return { albumList2: { album } };
  });
  expect(await getAllAlbums(SESSION)).toHaveLength(700);
  expect(calls).toHaveLength(2);
});

it('collects the songs of an artist from the oldest album', async () => {
  server(({ endpoint, params }) =>
    endpoint === 'getArtist'
      ? {
          artist: {
            album: [
              { id: 'new', year: 2020 },
              { id: 'old', year: 1990 },
            ],
          },
        }
      : { album: { song: [song(`${params.get('id')}-1`)] } },
  );
  expect((await getArtistSongs(SESSION, 'x')).map((s) => s.id)).toEqual(['old-1', 'new-1']);
});

it('stars songs and albums', async () => {
  const calls = server();
  await setStarred(SESSION, 'song', '1', true);
  await setStarred(SESSION, 'album', '2', false);
  expect(calls[0]).toMatchObject({ endpoint: 'star' });
  expect(calls[0]!.params.get('id')).toBe('1');
  expect(calls[1]).toMatchObject({ endpoint: 'unstar' });
  expect(calls[1]!.params.get('albumId')).toBe('2');
});

it('saves and restores the playback', async () => {
  const calls = server(({ endpoint }) =>
    endpoint === 'getPlayQueueByIndex'
      ? { playQueueByIndex: { entry: [song('a'), song('b')], currentIndex: 1, position: 4200 } }
      : {},
  );
  const queue = await getRemoteQueue(SESSION);
  expect(queue).toMatchObject({ index: 1, position: 4.2 });
  await saveRemoteQueue(SESSION, queue!);
  expect(Object.fromEntries(calls[1]!.params)).toMatchObject({
    currentIndex: '1',
    position: '4200',
  });
  await saveRemoteQueue(SESSION, { songs: [], index: -1, position: 0 });
  expect(calls[2]!.params.has('currentIndex')).toBe(false);
});

it('has no playback to restore when the server has none', async () => {
  server(() => ({ playQueueByIndex: { username: 'alice' } }));
  expect(await getRemoteQueue(SESSION)).toBeNull();
});

it('asks for the original file or a lighter one', async () => {
  expect(streamUrl(SESSION, '1', 'original')).toContain('format=raw');
  expect(streamUrl(SESSION, '1', 'saver')).toContain('format=mp3&maxBitRate=160');
  const calls = server();
  await prepareStream(SESSION, '1');
  expect(calls[0]).toMatchObject({ endpoint: 'stream', method: 'HEAD' });
});

it('tells an expired session from a server that does not answer', async () => {
  server(() => new Response('', { status: 403 }));
  expect(await ping(SESSION)).toBe(false);
  server(() => ({ status: 'failed', error: { code: 40, message: 'no' } }));
  expect(await ping(SESSION)).toBe(false);
  server(() => new Response('', { status: 502 }));
  await expect(ping(SESSION)).rejects.toThrow('502');
  server();
  expect(await ping(SESSION)).toBe(true);
});

it('never lets a scrobble or a preparation fail out loud', async () => {
  server(() => {
    throw new Error('offline');
  });
  await expect(scrobble(SESSION, '1', true)).resolves.toBeUndefined();
  await expect(prepareStream(SESSION, '1')).resolves.toBeUndefined();
});
