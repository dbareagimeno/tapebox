// @vitest-environment jsdom
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import { getPlaylist, removeSongAt, replaceSongs, updateDetails } from '../api/playlists';
import { getStarred, setStarred } from '../api/library';
import type { Playlist, Session, Song } from '../domain/types';
import { AuthProvider, useAuth } from './AuthContext';
import { FavoritesProvider, useFavorites } from './FavoritesContext';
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
import { useRemoteQueue } from './useRemoteQueue';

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
  getStarred: vi.fn(async () => ({ songs: [song('1')], albums: [{ id: '1' }], artists: [] })),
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
  removeSongAt: vi.fn(async () => undefined),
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
  it('keeps songs and albums apart', async () => {
    const favorites = await setup(useFavorites);
    await waitFor(() => expect(favorites().isFavorite('song', '1')).toBe(true));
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
    vi.mocked(removeSongAt).mockImplementation(async (_, __, index) => {
      server.songs = server.songs.filter((___, i) => i !== index);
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
