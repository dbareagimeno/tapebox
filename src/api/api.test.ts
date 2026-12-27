import { afterEach, expect, it, vi } from 'vitest';
import type { Playlist, Session } from '../domain/types';
import { ping } from './client';
import {
  getAllAlbums,
  getArtistInfo,
  getArtistRadio,
  getArtistSongs,
  getRandomSongs,
  getSongRadio,
  getTopSongs,
  setStarred,
} from './library';
import { getLyrics, prepareStream, scrobble, streamUrl } from './media';
import { getRemoteQueue, saveRemoteQueue } from './playQueue';
import { addSongs, removeSongsAt, replaceSongs } from './playlists';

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

it('stars songs, albums and artists', async () => {
  const calls = server();
  await setStarred(SESSION, 'song', '1', true);
  await setStarred(SESSION, 'album', '2', false);
  await setStarred(SESSION, 'artist', '3', true);
  expect(calls[0]).toMatchObject({ endpoint: 'star' });
  expect(calls[0]!.params.get('id')).toBe('1');
  expect(calls[1]).toMatchObject({ endpoint: 'unstar' });
  expect(calls[1]!.params.get('albumId')).toBe('2');
  expect(calls[2]!.params.get('artistId')).toBe('3');
});

it('removes several songs of a playlist at once', async () => {
  const calls = server();
  await removeSongsAt(SESSION, 'p', [3, 1]);
  expect(calls[0]!.params.getAll('songIndexToRemove')).toEqual(['3', '1']);
});

it('asks for songs to discover', async () => {
  const calls = server(({ endpoint }) => {
    if (endpoint === 'getRandomSongs') return { randomSongs: { song: [song('r')] } };
    if (endpoint === 'getTopSongs') return { topSongs: { song: [song('t')] } };
    return {
      artistInfo2: {
        similarArtist: [
          { id: 'a', name: 'A' },
          { id: '', name: 'Gone' },
        ],
      },
    };
  });
  expect(await getRandomSongs(SESSION, 5)).toEqual([song('r')]);
  expect(await getTopSongs(SESSION, 'Ada')).toEqual([song('t')]);
  expect((await getArtistInfo(SESSION, 'x')).similarArtists.map((a) => a.id)).toEqual(['a']);
  expect(calls.map((c) => c.endpoint)).toEqual(['getRandomSongs', 'getTopSongs', 'getArtistInfo2']);
  expect(calls[1]!.params.get('artist')).toBe('Ada');
  server(() => ({}));
  expect(await getRandomSongs(SESSION)).toEqual([]);
  expect(await getTopSongs(SESSION, 'Ada')).toEqual([]);
  expect((await getArtistInfo(SESSION, 'x')).similarArtists).toEqual([]);
});

it('starts a radio with similar songs, or something else when there are none', async () => {
  let similar = [song('seed'), song('b')];
  server(({ endpoint }) => {
    if (endpoint === 'getSimilarSongs2') return { similarSongs2: { song: similar } };
    if (endpoint === 'getRandomSongs') return { randomSongs: { song: [song('r')] } };
    if (endpoint === 'getArtist') return { artist: { album: [{ id: 'x' }] } };
    return { album: { song: [song('own')] } };
  });
  const seed = song('seed');
  expect((await getSongRadio(SESSION, seed)).map((s) => s.id)).toEqual(['seed', 'b']);
  expect((await getArtistRadio(SESSION, 'a')).map((s) => s.id)).toEqual(['seed', 'b']);
  similar = [];
  expect((await getSongRadio(SESSION, seed)).map((s) => s.id)).toEqual(['seed', 'r']);
  expect((await getArtistRadio(SESSION, 'a')).map((s) => s.id)).toEqual(['own']);
  server(({ endpoint }) =>
    endpoint === 'getSimilarSongs2'
      ? new Response('', { status: 500 })
      : { randomSongs: { song: [song('r')] } },
  );
  expect((await getSongRadio(SESSION, seed)).map((s) => s.id)).toEqual(['seed', 'r']);
  server(() => ({}));
  expect(await getSongRadio(SESSION, seed)).toEqual([seed]);
});

it('finds the lyrics in the file, or asks for them by artist and title', async () => {
  const seed = { ...song('1'), artist: 'Ada', title: 'Alpha' };
  let structured: unknown[] = [{ synced: true, line: [{ start: 1000, value: 'Hi' }] }];
  const calls = server(({ endpoint }) =>
    endpoint === 'getLyricsBySongId'
      ? { lyricsList: { structuredLyrics: structured } }
      : { lyrics: { value: 'Plain' } },
  );
  expect(await getLyrics(SESSION, seed)).toEqual({
    synced: true,
    lines: [{ time: 1, text: 'Hi' }],
  });
  structured = [];
  expect((await getLyrics(SESSION, seed))?.lines[0]?.text).toBe('Plain');
  expect(calls[2]!.params.get('title')).toBe('Alpha');
  server(({ endpoint }) =>
    endpoint === 'getLyricsBySongId' ? new Response('', { status: 404 }) : {},
  );
  expect(await getLyrics(SESSION, seed)).toBeNull();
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
