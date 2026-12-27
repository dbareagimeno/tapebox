import type { StreamQuality } from '../domain/quality';
import type { Song } from '../domain/types';

const RETRY_DELAYS_MS = [1200, 4000, 10_000];
/**
 * Wait before falling back from an original file to MP3. Some mobile browsers
 * (notably Android Chrome on certain FLACs) stall in the decoder without firing
 * `error`.
 */
const STALL_FALLBACK_MS = 5000;
/** Seconds that must play after a retry before the retry allowance is restored. */
const RECOVERED_AFTER_S = 5;
/** A song counts as listened after half of it or four minutes, whatever comes first. */
const LISTENED_MAX_S = 240;
/** MediaError codes that mean the browser cannot decode the stream, not a network drop. */
const DECODE_ERROR_CODES = new Set([3, 4]);

export interface TrackStatus {
  isPlaying: boolean;
  isBuffering: boolean;
  error: string | null;
  /** What the server is sending, or null with nothing loaded. */
  quality: StreamQuality | null;
}

export interface Progress {
  currentTime: number;
  duration: number;
}

export interface TrackHost {
  /** null without a session. */
  sourceUrl: (song: Song, quality: StreamQuality) => string | null;
  preferredQuality: () => StreamQuality;
  onStatus: (patch: Partial<TrackStatus>) => void;
  onProgress: (progress: Progress) => void;
  onListened: (song: Song) => void;
  onEnded: () => void;
}

/**
 * Plays one song at a time on a single persistent <audio> element, which is
 * critical for background playback on iOS Safari and Android Chrome: it is
 * never recreated, and `play()` is always called synchronously from the tap or
 * from the `ended` event.
 */
export class AudioTrack {
  private readonly host: TrackHost;
  private el: HTMLAudioElement | null = null;
  private song: Song | null = null;
  private quality: StreamQuality = 'original';
  /** Whether the user wants sound, even while loading or waiting for a retry. */
  private wantsPlay = false;
  /** Last known position; survives the element resetting itself on errors. */
  private position = 0;
  /** Position to restore once the (re)loaded source has metadata. */
  private pendingSeek: number | null = null;
  private listened = false;
  private retryCount = 0;
  private retryPosition = 0;
  private retryTimer: number | undefined;
  private fallbackTimer: number | undefined;

  constructor(host: TrackHost) {
    this.host = host;
  }

  get isWanted(): boolean {
    return this.wantsPlay;
  }

  /** Listens to the element until the returned function is called. */
  attach(el: HTMLAudioElement): () => void {
    this.el = el;
    const listeners: [string, () => void][] = [
      ['play', () => this.handlePlay(el)],
      ['pause', () => this.handlePause(el)],
      ['waiting', () => this.host.onStatus({ isBuffering: true })],
      ['canplay', () => this.handleCanPlay()],
      ['playing', () => this.handlePlaying()],
      ['loadedmetadata', () => this.handleMetadata(el)],
      ['timeupdate', () => this.handleTimeUpdate(el)],
      [
        'ended',
        () => {
          // Late event of the previous song, when another one was chosen right then
          if (el.readyState === 0 || el.seeking) return;
          this.listened = false;
          this.host.onEnded();
        },
      ],
      ['error', () => this.handleError(el)],
    ];
    for (const [name, listener] of listeners) el.addEventListener(name, listener);
    return () => {
      this.cancelRetry();
      this.cancelFallback();
      for (const [name, listener] of listeners) el.removeEventListener(name, listener);
      this.el = null;
    };
  }

  /** Plays a song from the beginning, or from `startAt`. Returns false if it cannot. */
  start(song: Song, startAt = 0): boolean {
    const { el } = this;
    if (!el || this.host.sourceUrl(song, 'original') === null) return false;
    this.retryCount = 0;
    this.listened = false;
    if (startAt === 0 && this.canRewind(el, song)) {
      this.cancelRetry();
      this.cancelFallback();
      this.pendingSeek = null;
      this.setPosition(0, song.duration);
      this.host.onStatus({ error: null });
      el.currentTime = 0;
      this.playElement(el);
    } else {
      this.load(song, startAt, this.host.preferredQuality());
    }
    return true;
  }

  /** Continues with the song. Returns whether it had to start it instead. */
  resume(song: Song, startAt = 0): boolean {
    const { el } = this;
    if (!el) return false;
    if (!el.src || this.song?.id !== song.id) return this.start(song, startAt);
    if (el.ended) return this.start(song);
    if (el.error) {
      // A failed element never recovers through play() alone
      this.retryCount = 0;
      this.load(song, this.position, this.quality);
    } else if (this.pendingSeek !== null && el.readyState > 0) {
      // Moved while paused on a stream that could not seek
      this.load(song, this.pendingSeek, this.quality);
    } else {
      this.playElement(el);
    }
    return false;
  }

  pause(): void {
    this.cancelRetry();
    this.cancelFallback();
    this.wantsPlay = false;
    this.el?.pause();
    this.host.onStatus({ isPlaying: false, isBuffering: false });
  }

  seek(time: number): void {
    const { el, song } = this;
    if (!el || !song) return;
    const duration = Number.isFinite(el.duration) ? el.duration : song.duration;
    const target = Math.max(0, duration > 0 ? Math.min(time, duration) : time);
    if (el.readyState === 0) {
      this.pendingSeek = target;
    } else if (this.isBeingTranscoded(el)) {
      // By now the server has probably finished. If paused, it is loaded on resume.
      if (this.wantsPlay) this.load(song, target, this.quality);
      else this.pendingSeek = target;
    } else {
      el.currentTime = target;
    }
    this.setPosition(target, duration);
  }

  setVolume(volume: number): void {
    if (this.el) this.el.volume = volume;
  }

  /** Releases the current source. */
  unload(): void {
    this.cancelRetry();
    this.cancelFallback();
    this.wantsPlay = false;
    this.pendingSeek = null;
    this.song = null;
    const { el } = this;
    if (el) {
      el.pause();
      el.removeAttribute('src');
      el.load();
    }
    this.setPosition(0, 0);
    this.host.onStatus({ isPlaying: false, isBuffering: false, error: null, quality: null });
  }

  /**
   * Until the server has the whole song it does not accept seeking. Safari
   * reports it as an infinite duration and Chrome as an empty seekable range.
   */
  private isBeingTranscoded(el: HTMLAudioElement): boolean {
    if (this.quality === 'original') return false;
    const { duration, seekable } = el;
    return !Number.isFinite(duration) || seekable.length === 0 || seekable.end(0) === 0;
  }

  private canRewind(el: HTMLAudioElement, song: Song): boolean {
    return (
      Boolean(el.src) &&
      !el.error &&
      this.song?.id === song.id &&
      !this.isBeingTranscoded(el) &&
      this.quality === this.host.preferredQuality()
    );
  }

  private load(song: Song, startAt: number, quality: StreamQuality): void {
    const { el } = this;
    const url = this.host.sourceUrl(song, quality);
    if (!el || url === null) return;
    this.cancelRetry();
    this.cancelFallback();
    this.song = song;
    this.quality = quality;
    this.pendingSeek = startAt > 0 ? startAt : null;
    this.setPosition(startAt, song.duration);
    this.host.onStatus({ error: null, quality });
    el.src = url;
    el.load();
    this.playElement(el);
    if (quality === 'original' && el.readyState < HTMLMediaElement.HAVE_FUTURE_DATA) {
      this.scheduleFallback(song);
    }
  }

  private playElement(el: HTMLAudioElement): void {
    this.wantsPlay = true;
    // Already playing: Safari would not send the event that says it is ready
    const isReady = !el.paused && el.readyState >= HTMLMediaElement.HAVE_FUTURE_DATA;
    this.host.onStatus({ isBuffering: !isReady });
    el.play().catch((err: unknown) => {
      // AbortError is normal when skipping quickly; load failures arrive as `error` events
      if (!(err instanceof DOMException) || err.name !== 'NotAllowedError') return;
      this.cancelFallback();
      this.wantsPlay = false;
      this.host.onStatus({
        isPlaying: false,
        isBuffering: false,
        error: 'Toca reproducir para iniciar el audio.',
      });
    });
  }

  private setPosition(currentTime: number, duration: number): void {
    this.position = currentTime;
    this.host.onProgress({ currentTime, duration });
  }

  private cancelRetry(): void {
    window.clearTimeout(this.retryTimer);
    this.retryTimer = undefined;
  }

  private cancelFallback(): void {
    window.clearTimeout(this.fallbackTimer);
    this.fallbackTimer = undefined;
  }

  private scheduleFallback(song: Song): void {
    this.fallbackTimer = window.setTimeout(() => {
      this.fallbackTimer = undefined;
      this.load(song, this.position, 'saver');
    }, STALL_FALLBACK_MS);
  }

  private alternateQuality(): StreamQuality {
    return this.quality === 'saver' ? 'original' : 'saver';
  }

  private durationOf(el: HTMLAudioElement): number {
    return Number.isFinite(el.duration) && el.duration > 0
      ? el.duration
      : (this.song?.duration ?? 0);
  }

  private handlePlay(el: HTMLAudioElement): void {
    if (el.paused) return; // late event, it has been paused since
    // The system may resume on its own, e.g. after a call
    this.wantsPlay = true;
    this.host.onStatus({ isPlaying: true, error: null });
  }

  private handlePause(el: HTMLAudioElement): void {
    // Also covers pauses from the system (calls, unplugged headphones).
    // A late event must not cancel a play() that has already been requested, and
    // the pause Chrome emits after a load failure must not cancel the retry.
    if (!el.paused || el.error) return;
    this.cancelFallback();
    if (!el.ended) this.wantsPlay = false;
    this.host.onStatus({ isPlaying: false, isBuffering: false });
  }

  private handleCanPlay(): void {
    this.cancelFallback();
    this.host.onStatus({ isBuffering: false });
  }

  private handlePlaying(): void {
    this.cancelFallback();
    this.host.onStatus({ isBuffering: false, isPlaying: true });
  }

  private handleMetadata(el: HTMLAudioElement): void {
    const target = this.pendingSeek;
    if (target !== null && this.song && this.isBeingTranscoded(el)) {
      // It cannot start halfway either: use the original file for this song,
      // unless it was paused meanwhile
      if (this.wantsPlay) this.load(this.song, target, 'original');
      return;
    }
    if (target !== null) el.currentTime = target;
    this.pendingSeek = null;
    this.setPosition(this.position, this.durationOf(el));
  }

  private handleTimeUpdate(el: HTMLAudioElement): void {
    // Ignore the element's reset to 0 while a reload is restoring the position
    if (this.pendingSeek !== null || el.error || !el.src) return;
    const time = el.currentTime || 0;
    const duration = this.durationOf(el);
    this.setPosition(time, duration);
    if (this.retryCount > 0 && time > this.retryPosition + RECOVERED_AFTER_S) this.retryCount = 0;
    if (!this.song || this.listened || duration <= 0) return;
    if (time >= Math.min(duration * 0.5, LISTENED_MAX_S)) {
      this.listened = true;
      this.host.onListened(this.song);
    }
  }

  private handleError(el: HTMLAudioElement): void {
    const { song } = this;
    if (!song || !el.src || !el.error) return;
    this.cancelFallback();
    if (this.wantsPlay && this.retryCount === 0 && DECODE_ERROR_CODES.has(el.error.code)) {
      this.retryCount = 1;
      this.load(song, this.position, this.alternateQuality());
      return;
    }
    const delay = RETRY_DELAYS_MS[this.retryCount];
    if (this.wantsPlay && delay !== undefined) {
      this.scheduleRetry(song, delay);
      return;
    }
    const wasWanted = this.wantsPlay;
    this.wantsPlay = false;
    this.host.onStatus({
      isPlaying: false,
      isBuffering: false,
      ...(wasWanted && { error: 'No se pudo reproducir la pista. Comprueba la conexión.' }),
    });
  }

  /** Transient mobile network drop: reload and continue where it stopped. */
  private scheduleRetry(song: Song, delay: number): void {
    this.cancelRetry();
    this.retryCount += 1;
    this.retryPosition = this.position;
    // Perhaps the failure is the transcoding and not the network
    const quality = this.retryCount > 1 ? 'original' : this.quality;
    this.retryTimer = window.setTimeout(() => {
      this.load(song, this.position, quality);
    }, delay);
    this.host.onStatus({ isBuffering: true });
  }
}
