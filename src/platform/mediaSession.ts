import type { Song } from '../domain/types';

export interface MediaControls {
  play: () => void;
  pause: () => void;
  next: () => void;
  prev: () => void;
  seek: (time: number) => void;
}

/** Those of `CoverArt`, so the covers are already loaded. */
const ARTWORK_SIZES = [120, 300, 600];

const session = (): MediaSession | null =>
  'mediaSession' in navigator ? navigator.mediaSession : null;

/** Song shown on the lock screen, notification and Bluetooth devices. */
export function showMetadata(song: Song | null, coverUrl: (size: number) => string | null): void {
  const media = session();
  if (!media) return;
  if (!song) {
    media.metadata = null;
    return;
  }
  const artwork = ARTWORK_SIZES.flatMap((size) => {
    const src = coverUrl(size);
    return src ? [{ src, sizes: `${size}x${size}`, type: 'image/jpeg' }] : [];
  });
  try {
    media.metadata = new MediaMetadata({
      title: song.title,
      artist: song.artist ?? 'Artista desconocido',
      album: song.album ?? '',
      artwork:
        artwork.length > 0
          ? artwork
          : [{ src: '/icon-512.png', sizes: '512x512', type: 'image/png' }],
    });
  } catch {
    // MediaMetadata not supported
  }
}

export function showPlaybackState(state: MediaSessionPlaybackState): void {
  const media = session();
  if (media) media.playbackState = state;
}

export function showPosition(position: number, duration: number): void {
  if (!Number.isFinite(duration) || duration <= 0) return;
  try {
    session()?.setPositionState({
      duration,
      playbackRate: 1,
      position: Math.max(0, Math.min(position, duration)),
    });
  } catch {
    // Safari can throw if duration and position momentarily disagree
  }
}

/**
 * Handles the system controls until the returned function is called.
 * No seekbackward/seekforward: iOS may show ±10 s buttons in place of the track buttons.
 */
export function handleControls(controls: MediaControls): () => void {
  const media = session();
  if (!media) return () => undefined;

  const handlers: [MediaSessionAction, MediaSessionActionHandler][] = [
    ['play', controls.play],
    ['pause', controls.pause],
    ['previoustrack', controls.prev],
    ['nexttrack', controls.next],
    [
      'seekto',
      ({ seekTime }) => {
        if (typeof seekTime === 'number') controls.seek(seekTime);
      },
    ],
    [
      'stop',
      () => {
        controls.pause();
        controls.seek(0);
      },
    ],
  ];
  const set = (action: MediaSessionAction, handler: MediaSessionActionHandler | null) => {
    try {
      media.setActionHandler(action, handler);
    } catch {
      // Action not supported
    }
  };
  for (const [action, handler] of handlers) set(action, handler);
  return () => {
    for (const [action] of handlers) set(action, null);
  };
}
