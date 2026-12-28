// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { AlbumCard } from './Cards';

vi.mock('../state/AuthContext', () => ({ useAuth: () => ({ session: null }) }));
vi.mock('../state/NavigationContext', () => ({ useNavigation: () => ({}) }));
vi.mock('../state/PlayerContext', () => ({ usePlayerEngine: () => ({}) }));
vi.mock('../state/useLoad', () => ({
  useLoad: () => ({ data: { song: [{ id: '1', title: 'One', duration: 100 }] } }),
}));

beforeEach(() => {
  vi.useFakeTimers();
  render(<AlbumCard album={{ id: 'a', name: 'Alpha', songCount: 1, duration: 100 }} />);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const rest = () => {
  act(() => {
    vi.advanceTimersByTime(200);
  });
};
const quickPlay = () => screen.queryByRole('button', { name: 'Reproducir Alpha' });
const cover = () => screen.getByRole('button', { name: /^Alpha/ });
const menu = () => screen.getByRole('button', { name: /^Más opciones/ });

it('offers to play while the mouse is on the card, also over the button itself', () => {
  fireEvent.mouseOver(cover());
  expect(quickPlay()).toBeNull();
  rest();
  const button = quickPlay()!;
  fireEvent.mouseOut(cover(), { relatedTarget: button });
  fireEvent.mouseOver(button, { relatedTarget: cover() });
  expect(quickPlay()).not.toBeNull();
  fireEvent.mouseOut(button, { relatedTarget: document.body });
  expect(quickPlay()).toBeNull();
});

it('ignores a mouse that only passes over', () => {
  fireEvent.mouseOver(cover());
  fireEvent.mouseOut(cover(), { relatedTarget: document.body });
  rest();
  expect(quickPlay()).toBeNull();
});

it('stays while the keyboard is anywhere in the card', () => {
  act(() => cover().focus());
  rest();
  act(() => quickPlay()!.focus());
  expect(quickPlay()).not.toBeNull();
  fireEvent.mouseOver(cover());
  fireEvent.mouseOut(cover(), { relatedTarget: document.body });
  expect(quickPlay()).not.toBeNull();
  act(() => menu().focus());
  act(() => menu().blur());
  expect(quickPlay()).toBeNull();
});

it('stays under the mouse when the focus goes nowhere, as when clicking in Safari', () => {
  act(() => cover().focus());
  fireEvent.mouseOver(cover());
  rest();
  act(() => cover().blur());
  expect(quickPlay()).not.toBeNull();
});
