// @vitest-environment jsdom
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import {
  deletePlaylist,
  getPlaylist,
  removeSongsAt,
  replaceSongs,
  updateDetails,
} from '../api/playlists';
import { getStarred, search, setStarred } from '../api/library';
import type { Playlist, Session, Song } from '../domain/types';
import { AuthProvider, useAuth } from './AuthContext';
import { FavoritesProvider, useFavorites } from './FavoritesContext';
import { clearLoadCache } from './loadCache';
import { NavigationProvider, useNavigation } from './NavigationContext';
import { NoticeProvider, useNotice } from './NoticeContext';
import { PlayerProvider, usePlayer } from './PlayerContext';
import { SettingsProvider, useSettings } from './SettingsContext';
import { useAlbumFilter } from './useAlbumFilter';
import { useKeyboardShortcuts } from './useKeyboardShortcuts';
import { invalidate, useLoad } from './useLoad';
import { usePlaylistActions } from './usePlaylistActions';
import { usePlaylistEditor } from './usePlaylistEditor';
import { useRecentSearches } from './useRecentSearches';
import { useRemembered } from './useRemembered';
import { useRemoteQueue } from './useRemoteQueue';
import { useSearch } from './useSearch';

const SESSION: Session = {
  username: 'alice',
  name: 'Alice',
  subsonicSalt: 's',
  subsonicToken: 't',
  isAdmin: false,
  mode: 'sso',
};
const song = (id: string): Song => ({ id, title: id, duration: 100 });

vi.mock('../api/auth', () => ({
  getSsoSession: async () => SESSION,
  loadSavedSession: () => null,
  clearSession: () => undefined,
}));
vi.mock('../api/library', () => ({
  search: vi.fn(async () => ({ songs: [song('found')], albums: [], artists: [] })),
  getStarred: vi.fn(async () => ({
    songs: [song('1')],
    albums: [{ id: '1' }],
    artists: [{ id: '7', name: 'Ada' }],
  })),
  setStarred: vi.fn(async () => undefined),
}));
vi.mock('../api/media', () => ({
  coverArtUrl: () => '/cover',
  prepareStream: async () => undefined,
  scrobble: async () => undefined,
  streamUrl: (_: Session, id: string) => `/stream/${id}`,
}));
vi.mock('../api/playlists', () => ({
  deletePlaylist: vi.fn(async () => undefined),
  getPlaylist: vi.fn(),
  removeSongsAt: vi.fn(async () => undefined),
  replaceSongs: vi.fn(async () => undefined),
  updateDetails: vi.fn(async () => undefined),
}));
vi.mock('../api/playQueue', () => ({
  getRemoteQueue: async () => ({ songs: [song('x'), song('y')], index: 1, position: 30 }),
  saveRemoteQueue: async () => undefined,
}));

const stored = new Map<string, string>();

beforeEach(() => {
  stored.clear();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => stored.set(key, value),
    removeItem: (key: string) => stored.delete(key),
  });
  window.history.pushState(null, '');
  vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue();
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockReturnValue();
  vi.spyOn(HTMLMediaElement.prototype, 'load').mockReturnValue();
});
afterEach(() => {
  cleanup();
  clearLoadCache();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function Providers({ children }: { children: ReactNode }) {
  return (
    <AuthProvider>
      <SettingsProvider>
        <NoticeProvider>
          <PlayerProvider>
            <FavoritesProvider>
              <NavigationProvider>{children}</NavigationProvider>
            </FavoritesProvider>
          </PlayerProvider>
        </NoticeProvider>
      </SettingsProvider>
    </AuthProvider>
  );
}

/** Renders a hook inside the app, once the session is ready. */
async function setup<T>(hook: () => T) {
  const { result } = renderHook(() => ({ value: hook(), session: useAuth().session }), {
    wrapper: Providers,
  });
  await waitFor(() => expect(result.current.session).not.toBeNull());
  return () => result.current.value;
}

describe('favorites', () => {
  it('keeps songs, albums and artists apart', async () => {
    const favorites = await setup(useFavorites);
    await waitFor(() => expect(favorites().isFavorite('song', '1')).toBe(true));
    expect(favorites().isFavorite('artist', '7')).toBe(true);
    expect(favorites().isFavorite('artist', '1')).toBe(false);
    await act(() => favorites().toggleFavorite('song', '1'));
    expect(setStarred).toHaveBeenCalledWith(SESSION, 'song', '1', false);
    expect(favorites().isFavorite('song', '1')).toBe(false);
    expect(favorites().isFavorite('album', '1')).toBe(true);
  });

  it('goes back and tells the user when the server fails', async () => {
    const app = await setup(() => ({ ...useFavorites(), notice: useNotice() }));
    await waitFor(() => expect(app().isFavorite('song', '1')).toBe(true));
    vi.mocked(setStarred).mockRejectedValueOnce(new Error('offline'));
    await act(() => app().toggleFavorite('song', '2'));
    expect(app().isFavorite('song', '2')).toBe(false);
    expect(app().notice).toMatch(/No se pudo/);
    vi.mocked(getStarred).mockRejectedValueOnce(new Error('offline'));
    await act(() => app().refreshFavorites());
    expect(app().isFavorite('song', '1')).toBe(true);
  });
});

describe('favorites in a hurry', () => {
  it('ignores an old answer after a tap, and understands two taps', async () => {
    const favorites = await setup(useFavorites);
    await waitFor(() => expect(favorites().isFavorite('song', '1')).toBe(true));
    let answer!: (value: Awaited<ReturnType<typeof getStarred>>) => void;
    vi.mocked(getStarred).mockReturnValueOnce(new Promise((resolve) => (answer = resolve)));
    const refresh = favorites().refreshFavorites();
    await act(() => favorites().toggleFavorite('song', '2'));
    await act(async () => {
      answer({ songs: [], albums: [], artists: [] });
      await refresh;
    });
    expect(favorites().isFavorite('song', '2')).toBe(true);
    vi.mocked(setStarred).mockClear();
    await act(async () => {
      const { toggleFavorite } = favorites();
      await Promise.all([toggleFavorite('song', '3'), toggleFavorite('song', '3')]);
    });
    expect(vi.mocked(setStarred).mock.calls.map((call) => call[3])).toEqual([true, false]);
    expect(favorites().isFavorite('song', '3')).toBe(false);
  });
});

describe('removing songs from a playlist', () => {
  it('removes the chosen ones, although the list on screen is old', async () => {
    const shown = [song('a'), song('b'), song('c')];
    const server = { songs: shown };
    vi.mocked(getPlaylist).mockImplementation(async () => {
      return { id: 'p', name: 'x', songCount: 3, duration: 300, entry: server.songs };
    });
    vi.mocked(removeSongsAt).mockImplementation(async (_, __, indexes) => {
      server.songs = server.songs.filter((___, i) => !indexes.includes(i));
    });
    const app = await setup(() =>
      usePlaylistActions({ id: 'p', name: 'x', songCount: 3, duration: 300, entry: shown }),
    );
    await act(async () => {
      const { remove } = app();
      await Promise.all([remove(0), remove(1), remove(0)]);
    });
    expect(server.songs.map(({ id }) => id)).toEqual(['c']);
  });

  it('removes several at once, even with repeated songs', async () => {
    const shown = [song('a'), song('b'), song('a'), song('c')];
    const server = { songs: shown };
    vi.mocked(getPlaylist).mockImplementation(async () => {
      return { id: 'p', name: 'x', songCount: 4, duration: 400, entry: server.songs };
    });
    vi.mocked(removeSongsAt).mockImplementation(async (_, __, indexes) => {
      server.songs = server.songs.filter((___, i) => !indexes.includes(i));
    });
    const app = await setup(() => ({
      ...usePlaylistActions({ id: 'p', name: 'x', songCount: 4, duration: 400, entry: shown }),
      notice: useNotice(),
    }));
    await act(() => app().removeMany([2, 3]));
    expect(server.songs.map(({ id }) => id)).toEqual(['a', 'b']);
    expect(app().notice).toBe('2 canciones quitadas');
    await act(() => app().removeMany([]));
    vi.mocked(getPlaylist).mockRejectedValueOnce(new Error('offline'));
    await act(() => app().removeMany([0, 1]));
    expect(app().notice).toMatch(/No se pudieron/);
  });

  it('asks before deleting the playlist', async () => {
    const app = await setup(() => ({
      ...usePlaylistActions({ id: 'p', name: 'Mix', songCount: 0, duration: 0 }),
      ...useNavigation(),
      notice: useNotice(),
    }));
    act(() => app().deleteAll());
    expect(app().overlays).toEqual(['confirm']);
    expect(app().subjects.confirm?.message).toContain('Mix');
    expect(deletePlaylist).not.toHaveBeenCalled();
    await act(async () => app().subjects.confirm?.onConfirm?.());
    await waitFor(() => expect(app().notice).toBe('Playlist eliminada'));
    expect(deletePlaylist).toHaveBeenCalledWith(SESSION, 'p');
    vi.mocked(deletePlaylist).mockRejectedValueOnce(new Error('offline'));
    await act(async () => app().subjects.confirm?.onConfirm?.());
    await waitFor(() => expect(app().notice).toMatch(/No se pudo eliminar/));
  });
});

describe('loading data', () => {
  it('reloads what changed, keeping it on screen if that fails', async () => {
    let calls = 0;
    const load = async () => {
      calls += 1;
      if (calls === 3) throw new Error('offline');
      return calls;
    };
    const app = await setup(() => useLoad('playlist:1', load));
    await waitFor(() => expect(app().data).toBe(1));
    act(() => invalidate('album', 'playlist'));
    await waitFor(() => expect(app().data).toBe(2));
    act(() => invalidate('playlist'));
    await waitFor(() => expect(app()).toMatchObject({ data: 2, failed: true }));
    act(() => app().reload());
    await waitFor(() => expect(app()).toMatchObject({ data: 4, failed: false }));
    act(() => invalidate('album'));
    expect(calls).toBe(4);
  });

  it('shows what was loaded before at once, and loads it again', async () => {
    let calls = 0;
    let answer!: (value: number) => void;
    const load = () => {
      calls += 1;
      if (calls === 1) return Promise.resolve(calls);
      return new Promise<number>((resolve) => (answer = resolve));
    };
    const first = await setup(() => useLoad('albums', load));
    await waitFor(() => expect(first().data).toBe(1));
    cleanup();
    const again = await setup(() => useLoad('albums', load));
    expect(again().data).toBe(1);
    act(() => answer(2));
    await waitFor(() => expect(again().data).toBe(2));
    cleanup();
    act(() => invalidate('albums'));
    const after = await setup(() => useLoad('albums', load));
    expect(after().data).toBeUndefined();
    act(() => answer(3));
    await waitFor(() => expect(after().data).toBe(3));
  });

  it('asks only once for what is already on its way, and forgets it all on logout', async () => {
    let calls = 0;
    const load = async () => {
      calls += 1;
      return calls;
    };
    const app = await setup(() => ({
      one: useLoad('mix', load, { keep: true }).data,
      other: useLoad('mix', load, { keep: true }).data,
      logout: useAuth().logout,
    }));
    await waitFor(() => expect(app()).toMatchObject({ one: 1, other: 1 }));
    act(() => app().logout());
    cleanup();
    const next = await setup(() => useLoad('mix', load, { keep: true }));
    await waitFor(() => expect(next().data).toBe(2));
  });

  it('keeps what is different every time until another is asked for', async () => {
    let calls = 0;
    const load = async () => {
      calls += 1;
      return calls;
    };
    const first = await setup(() => useLoad('mix', load, { keep: true }));
    await waitFor(() => expect(first().data).toBe(1));
    cleanup();
    const again = await setup(() => useLoad('mix', load, { keep: true }));
    await act(async () => undefined);
    expect(again().data).toBe(1);
    act(() => invalidate('mix'));
    await waitFor(() => expect(again().data).toBe(2));
  });

  it('finds what was typed when coming back to a view', async () => {
    const first = await setup(() => useRemembered('albums', ''));
    act(() => first()[1]('ada'));
    expect(first()[0]).toBe('ada');
    cleanup();
    expect((await setup(() => useRemembered('albums', '')))()[0]).toBe('ada');
    cleanup();
    clearLoadCache();
    expect((await setup(() => useRemembered('albums', '')))()[0]).toBe('');
  });
});

describe('searching', () => {
  it('waits for a pause while typing, and keeps the last matches meanwhile', async () => {
    const app = await setup(useSearch);
    expect(app()).toMatchObject({ matches: null, isLoading: false });
    act(() => app().setText('fo'));
    act(() => app().setText('fou '));
    expect(app().isLoading).toBe(true);
    await waitFor(() => expect(app().matches?.songs).toHaveLength(1));
    expect(vi.mocked(search).mock.calls.map((call) => call[1])).toEqual(['fou']);
    act(() => app().setText('found'));
    expect(app()).toMatchObject({ isLoading: true, matchedQuery: 'fou' });
    expect(app().matches).not.toBeNull();
    act(() => app().setFilter('songs'));
    act(() => app().setText(''));
    expect(app()).toMatchObject({ matches: null, filter: 'all', isLoading: false });
  });

  it('can be tried again after a failure', async () => {
    vi.mocked(search).mockRejectedValueOnce(new Error('offline'));
    const app = await setup(useSearch);
    act(() => app().setText('x'));
    await waitFor(() => expect(app().failed).toBe(true));
    act(() => app().retry());
    await waitFor(() => expect(app().matches?.songs).toHaveLength(1));
    expect(app().failed).toBe(false);
  });
});

describe('a question before acting', () => {
  it('keeps the sheet below when cancelled, and closes it too when confirmed', async () => {
    const app = await setup(useNavigation);
    act(() => app().openOverlay('edit'));
    act(() => app().openConfirm({ title: '?', confirmLabel: 'Sí', alsoClose: 'edit' }));
    expect(app().overlays).toEqual(['edit', 'confirm']);
    act(() => app().closeOverlay('confirm'));
    await waitFor(() => expect(app().overlays).toEqual(['edit']));
    act(() => app().openConfirm({ title: '?', confirmLabel: 'Sí', alsoClose: 'edit' }));
    act(() => app().closeOverlays(5));
    await waitFor(() => expect(app().overlays).toEqual([]));
    act(() => app().setShowLyrics(true));
    expect(app().showLyrics).toBe(true);
  });
});

describe('editing a playlist', () => {
  const playlist: Playlist = {
    id: 'p',
    name: 'Old',
    songCount: 2,
    duration: 200,
    entry: [song('a'), song('b')],
  };
  beforeEach(() => {
    vi.mocked(getPlaylist).mockResolvedValue(playlist);
    vi.mocked(replaceSongs).mockClear();
    vi.mocked(updateDetails).mockClear();
  });

  it('only sends what changed', async () => {
    const editor = await setup(() => usePlaylistEditor(playlist));
    expect(editor().isDirty).toBe(false);
    act(() => editor().update({ name: 'New ' }));
    await act(async () => expect(await editor().save()).toBe(true));
    expect(updateDetails).toHaveBeenCalledWith(SESSION, 'p', {
      name: 'New',
      comment: '',
      public: false,
    });
    expect(replaceSongs).not.toHaveBeenCalled();
  });

  it('saves the new order', async () => {
    const editor = await setup(() => usePlaylistEditor(playlist));
    act(() => editor().move(0, 1));
    await act(async () => expect(await editor().save()).toBe(true));
    expect(replaceSongs).toHaveBeenCalledWith(SESSION, playlist, ['b', 'a']);
    expect(updateDetails).not.toHaveBeenCalled();
  });

  it('does not undo what someone else added meanwhile', async () => {
    const editor = await setup(() => usePlaylistEditor(playlist));
    act(() => editor().remove(0));
    vi.mocked(getPlaylist).mockResolvedValue({ ...playlist, entry: [song('a'), song('z')] });
    await act(async () => expect(await editor().save()).toBe(false));
    expect(replaceSongs).not.toHaveBeenCalled();
    expect(editor().error).toMatch(/ha cambiado/);
    expect(editor().draft.songs).toHaveLength(1);
  });
});

describe('sheets', () => {
  it('replaces a menu with the sheet it opens, over the full player', async () => {
    const app = await setup(useNavigation);
    act(() => app().openOverlay('player'));
    act(() => app().openMenu({ kind: 'song', song: song('a') }));
    act(() => app().openPicker([song('a')]));
    expect(app().overlays).toEqual(['player', 'picker']);
    expect(app().subjects.picker).toHaveLength(1);
    act(() => app().closeOverlay('picker'));
    await waitFor(() => expect(app().overlays).toEqual(['player']));
  });
});

describe('keyboard', () => {
  const press = (key: string, init: KeyboardEventInit = {}, target: EventTarget = document.body) =>
    act(() => {
      target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, ...init }));
    });
  const setupKeyboard = () =>
    setup(() => {
      useKeyboardShortcuts();
      return { ...usePlayer(), ...useNavigation(), settings: useSettings() };
    });

  it('controls the player', async () => {
    const app = await setupKeyboard();
    act(() => app().playQueue([song('a'), song('b')]));
    press('ArrowRight', { shiftKey: true });
    expect(app().currentSong?.id).toBe('b');
    press('ArrowLeft', { shiftKey: true });
    expect(app().currentSong?.id).toBe('a');
    press('S', { shiftKey: true });
    expect(app().shuffle).toBe(true);
    press('r');
    expect(app().repeat).toBe('all');
    press('ArrowDown');
    expect(app().settings.volume).toBeCloseTo(0.95);
    press('m');
    expect(app().settings.muted).toBe(true);
    press('ArrowUp');
    expect(app().settings).toMatchObject({ volume: 1, muted: false });
    press('/');
    expect(app().route.view).toBe('search');
  });

  it('leaves alone what is typed, browser shortcuts and open sheets', async () => {
    const app = await setupKeyboard();
    const input = document.body.appendChild(document.createElement('input'));
    press('r', {}, input);
    press('r', { metaKey: true });
    act(() => app().openOverlay('settings'));
    press('r');
    expect(app().repeat).toBe('off');
    input.remove();
  });
});

describe('what this device remembers', () => {
  it('keeps valid settings and discards the rest', async () => {
    stored.set('tapebox.settings', JSON.stringify({ quality: 'saver', volume: 7, muted: 'yes' }));
    const settings = await setup(useSettings);
    expect(settings()).toMatchObject({ quality: 'saver', volume: 1, muted: false });
    act(() => settings().update({ volume: 0.5 }));
    expect(stored.get('tapebox.settings')).toContain('0.5');
  });

  it('only saves data by default where the connection is known', async () => {
    expect((await setup(useSettings))()).toMatchObject({
      quality: 'original',
      canDetectCellular: false,
    });
    cleanup();
    stored.clear();
    vi.stubGlobal('navigator', { connection: { type: 'cellular' } });
    expect((await setup(useSettings))()).toMatchObject({
      quality: 'auto',
      canDetectCellular: true,
    });
  });

  it('forgets the searches on logout, and never shows those of someone else', async () => {
    stored.set('tapebox.recent-searches', JSON.stringify({ user: 'bob', queries: ['secret'] }));
    const app = await setup(() => ({ ...useRecentSearches(), logout: useAuth().logout }));
    expect(app().recent).toEqual([]);
    act(() => app().remember('queen'));
    expect(app().recent).toEqual(['queen']);
    act(() => app().forgetAll());
    act(() => app().remember('abba'));
    act(() => app().logout());
    expect(stored.has('tapebox.recent-searches')).toBe(false);
  });

  it('keeps the order of the albums', async () => {
    const app = await setup(useAlbumFilter);
    act(() => app()[1]({ sort: 'year' }));
    expect((await setup(useAlbumFilter))()[0]).toMatchObject({ sort: 'year', genre: null });
  });
});

describe('another device', () => {
  it('offers its queue and plays it when accepted', async () => {
    const app = await setup(() => ({ ...useRemoteQueue(), song: usePlayer().currentSong }));
    await waitFor(() => expect(app().offer?.index).toBe(1));
    expect(app().song).toBeNull();
    act(() => app().accept());
    expect(app().song?.id).toBe('y');
    expect(app().offer).toBeNull();
  });

  it('can be dismissed', async () => {
    const app = await setup(useRemoteQueue);
    await waitFor(() => expect(app().offer).not.toBeNull());
    act(() => app().dismiss());
    expect(app().offer).toBeNull();
  });
});
