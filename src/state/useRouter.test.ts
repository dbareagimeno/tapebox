// @vitest-environment jsdom
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { useRouter } from './useRouter';

beforeEach(() => {
  window.history.pushState(null, '');
  window.scrollTo = vi.fn();
});
afterEach(cleanup);

const setup = () => {
  const { result } = renderHook(() => useRouter());
  return () => result.current;
};

it('goes back through views and falls back to home', async () => {
  const router = setup();
  act(() => router().navigate({ view: 'library', tab: 'artists' }));
  act(() => router().navigate({ view: 'artist', id: '1' }));
  act(() => router().goBack());
  await waitFor(() => expect(router().route).toEqual({ view: 'library', tab: 'artists' }));
  act(() => router().goBack());
  await waitFor(() => expect(router().route).toEqual({ view: 'home' }));
  act(() => router().goBack());
  expect(router().route).toEqual({ view: 'home' });
});

it('closes sheets one at a time with the system back button', async () => {
  const router = setup();
  act(() => router().openOverlay('player'));
  act(() => router().openOverlay('queue'));
  act(() => window.history.back());
  await waitFor(() => expect(router().overlays).toEqual(['player']));
  act(() => window.history.back());
  await waitFor(() => expect(router().overlays).toEqual([]));
});

it('navigates from a menu without the menu staying in history', async () => {
  const router = setup();
  act(() => router().openOverlay('menu'));
  act(() => {
    router().navigate({ view: 'album', id: '1' });
    router().closeOverlay('menu'); // the sheet always asks to close: must be a no-op
  });
  expect(router()).toMatchObject({ route: { view: 'album', id: '1' }, overlays: [] });
  act(() => router().goBack());
  await waitFor(() => expect(router().route.view).toBe('home'));
  expect(router().overlays).toEqual([]);
});

it('ignores a double tap on close', async () => {
  const router = setup();
  act(() => router().navigate({ view: 'album', id: '1' }));
  act(() => router().openOverlay('player'));
  act(() => {
    router().closeOverlay('player');
    router().closeOverlay('player');
  });
  await waitFor(() => expect(router().overlays).toEqual([]));
  expect(router().route.view).toBe('album');
});

it('closes every sheet at once', async () => {
  const router = setup();
  act(() => router().openOverlay('player'));
  act(() => router().openOverlay('queue'));
  act(() => router().closeAllOverlays());
  await waitFor(() => expect(router().overlays).toEqual([]));
});

it('keeps the view but not the sheets after a reload', () => {
  const router = setup();
  act(() => router().navigate({ view: 'album', id: '1' }));
  act(() => router().openOverlay('player'));
  const reloaded = setup();
  expect(reloaded().route).toEqual({ view: 'album', id: '1' });
  expect(reloaded().overlays).toEqual([]);
});
