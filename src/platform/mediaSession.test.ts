import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { showMetadata } from './mediaSession';

const media: { metadata: MediaMetadataInit | null } = { metadata: null };

beforeEach(() => {
  media.metadata = null;
  vi.stubGlobal('navigator', { mediaSession: media });
  vi.stubGlobal(
    'MediaMetadata',
    vi.fn(function (this: object, init: MediaMetadataInit) {
      Object.assign(this, init);
    }),
  );
});
afterEach(() => vi.unstubAllGlobals());

const SONG = { id: '1', title: 'One', duration: 100 };

it('offers the cover in the sizes the interface already loads', () => {
  showMetadata(SONG, (size) => `/cover/${size}`);
  expect(media.metadata?.artwork).toEqual([
    { src: '/cover/120', sizes: '120x120', type: 'image/jpeg' },
    { src: '/cover/300', sizes: '300x300', type: 'image/jpeg' },
    { src: '/cover/600', sizes: '600x600', type: 'image/jpeg' },
  ]);
});

it('shows the icon of the app without a cover, and nothing without a song', () => {
  showMetadata(SONG, () => null);
  expect(media.metadata?.artwork?.map(({ src }) => src)).toEqual(['/icon-512.png']);
  showMetadata(null, () => null);
  expect(media.metadata).toBeNull();
});
