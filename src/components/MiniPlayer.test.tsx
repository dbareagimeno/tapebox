// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { MiniPlayer } from './MiniPlayer';

const player = vi.hoisted(() => ({
  progress: { currentTime: 0, duration: 100 },
  listeners: new Set<() => void>(),
  favoriteRenders: 0,
}));
vi.mock('../state/PlayerContext', async () => {
  const { useSyncExternalStore } = await import('react');
  return {
    usePlayer: () => ({ currentSong: { id: '1', title: 'One', duration: 100 }, repeat: 'off' }),
    usePlaybackProgress: () =>
      useSyncExternalStore(
        (onChange) => {
          player.listeners.add(onChange);
          return () => player.listeners.delete(onChange);
        },
        () => player.progress,
      ),
  };
});
vi.mock('../state/NavigationContext', () => ({ useNavigation: () => ({}) }));
vi.mock('../state/AuthContext', () => ({ useAuth: () => ({ session: null }) }));
vi.mock('./VolumeControl', () => ({ VolumeControl: () => null }));
vi.mock('./FavoriteButton', () => ({
  FavoriteButton: () => {
    player.favoriteRenders += 1;
    return null;
  },
}));

/** A screen that can change its width. */
function stubScreen(matches: boolean) {
  const query = Object.assign(new EventTarget(), { matches });
  vi.stubGlobal('matchMedia', () => query);
  return (next: boolean) =>
    act(() => {
      query.matches = next;
      query.dispatchEvent(new Event('change'));
    });
}

beforeEach(() => {
  player.progress = { currentTime: 0, duration: 100 };
  player.favoriteRenders = 0;
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const summaries = () => screen.getAllByRole('button', { name: /^Abrir reproductor/ });
const slider = () => screen.queryByRole('slider');

it('shows the phone bar where the width is unknown', () => {
  vi.stubGlobal('matchMedia', undefined);
  render(<MiniPlayer />);
  expect(summaries()).toHaveLength(1);
  expect(slider()).toBeNull();
});

it('has only the bar that fits the screen', () => {
  const resize = stubScreen(true);
  render(<MiniPlayer />);
  expect(summaries()).toHaveLength(1);
  expect(slider()).not.toBeNull();
  resize(false);
  expect(summaries()).toHaveLength(1);
  expect(slider()).toBeNull();
});

it('only renders the progress of the desktop bar as the song plays', () => {
  stubScreen(true);
  render(<MiniPlayer />);
  const before = player.favoriteRenders;
  act(() => {
    player.progress = { currentTime: 42, duration: 100 };
    for (const notify of player.listeners) notify();
  });
  expect(screen.getByText('0:42')).toBeDefined();
  expect(player.favoriteRenders).toBe(before);
});
