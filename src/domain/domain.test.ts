import { describe, expect, it } from 'vitest';
import { moveItem, shuffleArray, uniqueKeys } from './array';
import { byReleaseYear, filterArtists, groupByLetter, indexLetter } from './artists';
import { formatTime, formatTotalDuration, greetingByHour, songsLabel } from './format';
import {
  availableDecades,
  availableGenres,
  DEFAULT_ALBUM_FILTER,
  discStarts,
  filterAlbums,
  hasFilters,
  sanitizeFilter,
  searchAlbums,
} from './library';
import { activeLine, fromStructured, fromText } from './lyrics';
import { canEdit, sameSongs, withoutDuplicates } from './playlists';
import { resolveQuality } from './quality';
import { addRecentSearch } from './recentSearches';
import { compareQueues, resumePoint } from './remoteQueue';
import { isExpired, sleepIn, sleepLabel } from './sleep';
import { matchesText } from './text';
import type { Album, Artist, Playlist, Song } from './types';

const songs = (ids: string): Song[] => [...ids].map((id) => ({ id, title: id, duration: 100 }));
const ids = (list: { id: string }[]) => list.map(({ id }) => id).join('');

describe('arrays', () => {
  it('moves items and ignores impossible moves', () => {
    expect(moveItem(['a', 'b', 'c'], 0, 2)).toEqual(['b', 'c', 'a']);
    expect(moveItem(['a', 'b', 'c'], 2, 0)).toEqual(['c', 'a', 'b']);
    expect(moveItem(['a'], 0, 5)).toEqual(['a']);
    expect(moveItem(['a'], -1, 0)).toEqual(['a']);
  });

  it('shuffles without losing anything', () => {
    const items = Array.from({ length: 50 }, (_, i) => i);
    const shuffled = shuffleArray(items);
    expect(shuffled).not.toEqual(items);
    expect([...shuffled].sort((a, b) => a - b)).toEqual(items);
  });

  it('gives repeated items different keys', () => {
    expect(uniqueKeys(songs('aba'))).toEqual(['a#1', 'b#1', 'a#2']);
  });
});

describe('albums', () => {
  const album = (id: string, extra: Partial<Album>): Album => ({
    id,
    name: id,
    songCount: 1,
    duration: 1,
    ...extra,
  });
  const albums = [
    album('b', { artist: 'Zoe', year: 1999, genre: 'Rock', created: '2026-01-02' }),
    album('Á', { artist: 'Ana', year: 2005, genres: [{ name: 'Pop' }, { name: 'Rock' }] }),
    album('c', { artist: 'Ana', created: '2026-01-01' }),
  ];
  const shown = (filter: Partial<typeof DEFAULT_ALBUM_FILTER>) =>
    ids(filterAlbums(albums, { ...DEFAULT_ALBUM_FILTER, ...filter }));

  it('sorts ignoring accents, with ties by name', () => {
    expect(shown({})).toBe('Ábc');
    expect(shown({ descending: true })).toBe('cbÁ');
    expect(shown({ sort: 'artist' })).toBe('Ácb');
  });

  it('leaves albums without the value for the end in both directions', () => {
    expect(shown({ sort: 'year' })).toBe('bÁc');
    expect(shown({ sort: 'year', descending: true })).toBe('Ábc');
    expect(shown({ sort: 'added' })).toBe('cbÁ');
    expect(shown({ sort: 'added', descending: true })).toBe('bcÁ');
  });

  it('filters by genre and decade', () => {
    expect(availableGenres(albums)).toEqual(['Pop', 'Rock']);
    expect(availableDecades(albums)).toEqual([2000, 1990]);
    expect(shown({ genre: 'Rock' })).toBe('Áb');
    expect(shown({ genre: 'Rock', decade: 1990 })).toBe('b');
  });

  it('drops saved filters that no longer match anything', () => {
    const saved = { ...DEFAULT_ALBUM_FILTER, genre: 'Jazz', decade: 1990 };
    expect(sanitizeFilter(saved, albums)).toMatchObject({ genre: null, decade: 1990 });
    expect(sanitizeFilter({ ...saved, decade: 1950 }, albums).decade).toBeNull();
  });

  it('orders a discography from the oldest', () => {
    expect(ids(byReleaseYear(albums))).toBe('bÁc');
  });

  it('finds albums by name or artist, and knows when there are filters', () => {
    expect(ids(searchAlbums(albums, 'ZOE'))).toBe('b');
    expect(ids(searchAlbums(albums, 'a'))).toBe('Ác');
    expect(ids(searchAlbums(albums, ''))).toBe('bÁc');
    expect(hasFilters(DEFAULT_ALBUM_FILTER)).toBe(false);
    expect(hasFilters({ ...DEFAULT_ALBUM_FILTER, decade: 1990 })).toBe(true);
  });

  it('tells where each disc starts, only with more than one', () => {
    const disc = (id: string, discNumber?: number): Song => ({
      id,
      title: id,
      duration: 1,
      ...(discNumber !== undefined && { discNumber }),
    });
    expect([...discStarts([disc('a', 1), disc('b', 1)])]).toEqual([]);
    expect([...discStarts([disc('a'), disc('b', 2), disc('c', 2), disc('d', 3)])]).toEqual([
      [0, 1],
      [1, 2],
      [3, 3],
    ]);
  });
});

describe('artists', () => {
  const artist = (name: string, albumCount = 1): Artist => ({ id: name, name, albumCount });
  const artists = [artist('Zoe', 1), artist('Álvaro', 5), artist('abba', 2), artist('10cc', 2)];

  it('filters ignoring accents, and sorts by name or albums', () => {
    expect(ids(filterArtists(artists, '', 'name'))).toBe('10ccabbaÁlvaroZoe');
    expect(ids(filterArtists(artists, 'alv', 'name'))).toBe('Álvaro');
    expect(ids(filterArtists(artists, '', 'albums'))).toBe('Álvaro10ccabbaZoe');
  });

  it('groups them by initial', () => {
    expect(indexLetter('Ñu')).toBe('N');
    expect(indexLetter('¡Hola!')).toBe('#');
    const groups = groupByLetter(filterArtists([...artists, artist('Щ')], '', 'name'));
    expect(groups.map((group) => `${group.letter}${group.artists.length}`)).toEqual([
      '#2',
      'A2',
      'Z1',
    ]);
  });

  it('compares text as people type it', () => {
    expect(matchesText('  CAFE ', undefined, 'Un café')).toBe(true);
    expect(matchesText('té', 'Cafe')).toBe(false);
  });
});

describe('lyrics', () => {
  it('prefers the lyrics with times, applying their offset', () => {
    const lyrics = fromStructured([
      { synced: false, line: [{ value: 'plain' }] },
      {
        synced: true,
        offset: 500,
        line: [
          { start: 3000, value: 'second' },
          { start: 1000, value: 'first' },
        ],
      },
    ]);
    expect(lyrics).toEqual({
      synced: true,
      lines: [
        { time: 0.5, text: 'first' },
        { time: 2.5, text: 'second' },
      ],
    });
    expect(activeLine(lyrics!, 0)).toBe(-1);
    expect(activeLine(lyrics!, 1)).toBe(0);
    expect(activeLine(lyrics!, 99)).toBe(1);
  });

  it('falls back to lyrics without times, and to nothing', () => {
    const plain = fromStructured([
      { synced: true, line: [{ value: '' }] },
      { synced: true, line: [{ value: '' }, { value: 'only' }, { value: ' ' }] },
    ]);
    expect(plain).toEqual({ synced: false, lines: [{ time: null, text: 'only' }] });
    expect(activeLine(plain!, 10)).toBe(-1);
    expect(fromStructured([])).toBeNull();
    expect(fromStructured([{ synced: true }])).toBeNull();
  });

  it('reads plain text and LRC', () => {
    expect(fromText('\n  Hello \r\nworld\n\n')).toEqual({
      synced: false,
      lines: [
        { time: null, text: 'Hello' },
        { time: null, text: 'world' },
      ],
    });
    expect(fromText('[ar:Someone]\n[00:05.50]Later\n[00:01.00][01:00]Twice')).toEqual({
      synced: true,
      lines: [
        { time: 1, text: 'Twice' },
        { time: 5.5, text: 'Later' },
        { time: 60, text: 'Twice' },
      ],
    });
    expect(fromText('  \n ')).toBeNull();
  });
});

describe('playlists', () => {
  const playlist = (extra: Partial<Playlist>): Playlist => ({
    id: '1',
    name: 'x',
    songCount: 0,
    duration: 0,
    ...extra,
  });

  it('knows who can edit', () => {
    expect(canEdit(playlist({ readonly: true, owner: 'ana' }), 'ana')).toBe(false);
    expect(canEdit(playlist({ readonly: false, owner: 'ana' }), 'admin')).toBe(true);
    // Servers without OpenSubsonic do not say
    expect(canEdit(playlist({ owner: 'ana' }), 'ana')).toBe(true);
    expect(canEdit(playlist({ owner: 'ana' }), 'bob')).toBe(false);
    expect(canEdit(playlist({}), 'bob')).toBe(true);
  });

  it('finds which songs are new', () => {
    expect(ids(withoutDuplicates(songs('abca'), songs('b')))).toBe('ac');
    expect(sameSongs(songs('ab'), songs('ab'))).toBe(true);
    expect(sameSongs(songs('ab'), songs('ba'))).toBe(false);
    expect(sameSongs(songs('ab'), songs('a'))).toBe(false);
  });
});

describe('continuing from another device', () => {
  const remote = (list: string, index: number, position = 0) => ({
    songs: songs(list),
    index,
    position,
  });

  it('only offers something different', () => {
    const local = { songs: songs('abc'), index: 1 };
    expect(compareQueues(local, null)).toBe('none');
    expect(compareQueues(local, remote('', 0))).toBe('none');
    expect(compareQueues(local, remote('abc', 9))).toBe('none');
    expect(compareQueues(local, remote('abc', 1))).toBe('same');
    expect(compareQueues(local, remote('abc', 2))).toBe('other');
    expect(compareQueues(local, remote('abd', 1))).toBe('other');
  });

  it('starts over a song that was about to end', () => {
    expect(resumePoint(remote('a', 0, 50))).toBe(50);
    expect(resumePoint(remote('a', 0, 95))).toBe(0);
  });
});

it('tells how long the music will last', () => {
  const timer = sleepIn(15, 1000);
  expect(isExpired(timer, 1000 + 15 * 60_000 - 1)).toBe(false);
  expect(isExpired(timer, 1000 + 15 * 60_000)).toBe(true);
  expect(isExpired({ kind: 'song' }, Infinity)).toBe(false);
  expect(isExpired(null, Infinity)).toBe(false);
  expect(sleepLabel(timer, 1000)).toBe('Quedan 15 min');
  expect(sleepLabel(timer, Infinity)).toBe('Quedan 1 min');
  expect(sleepLabel({ kind: 'song' }, 0)).toBe('Al acabar la canción');
});

it('saves data only when asked to, or with a mobile connection', () => {
  expect(resolveQuality('auto', true)).toBe('saver');
  expect(resolveQuality('auto', false)).toBe('original');
  expect(resolveQuality('auto', null)).toBe('original');
  expect(resolveQuality('saver', false)).toBe('saver');
  expect(resolveQuality('original', true)).toBe('original');
});

it('remembers the last searches once each', () => {
  expect(addRecentSearch(['queen', 'abba'], ' ABBA ')).toEqual(['ABBA', 'queen']);
  expect(addRecentSearch(['a'], '  ')).toEqual(['a']);
  expect(addRecentSearch([...'12345678'], '9')).toHaveLength(8);
});

it('formats', () => {
  expect([0, 65, 3661, NaN].map(formatTime)).toEqual(['0:00', '1:05', '1:01:01', '0:00']);
  expect([0, 120, 3600, 3720].map(formatTotalDuration)).toEqual([
    '0 min',
    '2 min',
    '1 h',
    '1 h 2 min',
  ]);
  expect([7, 15, 23].map(greetingByHour)).toEqual([
    'Buenos días',
    'Buenas tardes',
    'Buenas noches',
  ]);
  expect([songsLabel(1), songsLabel(2)]).toEqual(['1 pista', '2 pistas']);
});
