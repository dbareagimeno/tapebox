import type { StreamQuality } from '../domain/quality';
import {
  append,
  currentOf,
  EMPTY_QUEUE,
  insertNext,
  moveTo,
  nextPosition,
  previousPosition,
  removeAt,
  reorder,
  restoreQueue,
  setShuffle,
  songAt,
  startQueue,
  startShuffled,
  type QueueState,
} from '../domain/queue';
import { isExpired, sleepIn, type SleepTimer } from '../domain/sleep';
import type { RepeatMode, Song } from '../domain/types';
import * as mediaSession from '../platform/mediaSession';
import { readStored, writeStored } from '../platform/storage';
import { AudioTrack, type Progress, type TrackStatus } from './AudioTrack';
import { Store } from './Store';

const LAST_STATE_KEY = 'tapebox.player-state';
/** "Previous" restarts the song instead when it is further ahead than this. */
const RESTART_AFTER_S = 3;

export interface PlayerState extends TrackStatus {
  queue: QueueState;
  repeat: RepeatMode;
  sleep: SleepTimer | null;
}

export interface PlayerServices {
  streamUrl: (song: Song, quality: StreamQuality) => string;
  coverUrl: (song: Song, size: number) => string | null;
  quality: () => StreamQuality;
  /** Prepares a data-saving stream that will be needed soon. */
  prepare: (song: Song) => void;
  scrobble: (song: Song, submission: boolean) => void;
}

function loadStoredState(): Pick<PlayerState, 'queue' | 'repeat'> {
  const stored = readStored(LAST_STATE_KEY) as { repeat?: unknown } | null;
  const repeat = stored?.repeat;
  return {
    queue: restoreQueue(stored),
    repeat: repeat === 'all' || repeat === 'one' ? repeat : 'off',
  };
}

/**
 * Queue and playback, independent of React: `ended` and the lock screen
 * controls fire in background, when React may not render at all, so the state
 * here is always up to date and the UI only observes it.
 */
export class PlayerEngine {
  readonly state: Store<PlayerState>;
  /** Separate store: it changes several times per second. */
  readonly progress = new Store<Progress>({ currentTime: 0, duration: 0 });
  /** null without a session. */
  private services: PlayerServices | null = null;
  private readonly track: AudioTrack;
  private sleepTimeout: number | undefined;
  /** Where to start the restored song, if the server knows. */
  private restoredPosition = 0;
  private preparedId: string | null = null;

  constructor() {
    this.state = new Store<PlayerState>({
      ...loadStoredState(),
      isPlaying: false,
      isBuffering: false,
      error: null,
      quality: null,
      sleep: null,
    });
    this.track = new AudioTrack({
      sourceUrl: (song, quality) => this.services?.streamUrl(song, quality) ?? null,
      preferredQuality: () => this.services?.quality() ?? 'original',
      onStatus: (patch) => this.handleStatus(patch),
      onProgress: (progress) => this.handleProgress(progress),
      onListened: (song) => this.services?.scrobble(song, true),
      onEnded: () => this.handleEnded(),
    });
  }

  /** Connects the element and the system controls. */
  attach(el: HTMLAudioElement): () => void {
    const detachTrack = this.track.attach(el);
    const releaseControls = mediaSession.handleControls({
      play: this.resume,
      pause: this.pause,
      next: this.next,
      prev: this.prev,
      seek: this.seek,
    });
    return () => {
      detachTrack();
      releaseControls();
      window.clearTimeout(this.sleepTimeout);
    };
  }

  get currentSong(): Song | null {
    return currentOf(this.queue);
  }

  /**
   * Sets who is listening. Logging out stops the music and does not leave the
   * queue to the next user.
   */
  connect(services: PlayerServices | null): void {
    const hadSession = this.services !== null;
    this.services = services;
    if (services) this.showMetadata();
    else if (hadSession) this.clearQueue();
  }

  readonly playQueue = (songs: Song[], startIndex = 0, startAt = 0): void => {
    this.startWith(startQueue(songs, startIndex), startAt);
  };

  readonly shuffleQueue = (songs: Song[]): void => {
    this.startWith(startShuffled(songs));
  };

  readonly pause = (): void => {
    this.track.pause();
  };

  readonly resume = (): void => {
    const song = this.currentSong;
    if (!song) return;
    this.dropExpiredSleep();
    const started = this.track.resume(song, this.restoredPosition);
    this.restoredPosition = 0;
    if (started) this.services?.scrobble(song, false);
  };

  readonly togglePlay = (): void => {
    if (this.track.isWanted) this.pause();
    else this.resume();
  };

  readonly seek = (time: number): void => {
    const song = this.currentSong;
    if (song && this.state.get().quality === null) {
      // Nothing loaded yet: it will start there
      this.restorePosition(Math.max(0, Math.min(time, song.duration)));
      return;
    }
    this.track.seek(time);
  };

  readonly next = (): void => {
    const position = nextPosition(this.queue, this.state.get().repeat);
    if (position !== null) this.jumpTo(position);
  };

  readonly prev = (): void => {
    const position = previousPosition(this.queue, this.state.get().repeat);
    if (position === null || this.progress.get().currentTime > RESTART_AFTER_S) this.seek(0);
    else this.jumpTo(position);
  };

  readonly jumpTo = (position: number): void => {
    if (songAt(this.queue, position)) this.startWith(moveTo(this.queue, position));
  };

  readonly toggleShuffle = (): void => {
    this.commit(setShuffle(this.queue, !this.queue.shuffle));
  };

  readonly cycleRepeat = (): void => {
    const following: Record<RepeatMode, RepeatMode> = { off: 'all', all: 'one', one: 'off' };
    this.state.set({ repeat: following[this.state.get().repeat] });
    this.persist();
  };

  readonly addToQueue = (songs: Song[]): void => {
    if (this.queue.items.length === 0) this.playQueue(songs);
    else this.commit(append(this.queue, songs));
  };

  readonly playNext = (songs: Song[]): void => {
    if (this.queue.items.length === 0) this.playQueue(songs);
    else this.commit(insertNext(this.queue, songs));
  };

  readonly moveInQueue = (from: number, to: number): void => {
    this.commit(reorder(this.queue, from, to));
  };

  readonly removeFromQueue = (position: number): void => {
    const wasCurrent = position === this.queue.pos;
    const queue = removeAt(this.queue, position);
    if (queue === this.queue) return;
    if (wasCurrent && this.track.isWanted && currentOf(queue)) {
      this.startWith(queue);
      return;
    }
    this.commit(queue);
    if (wasCurrent) this.unload();
  };

  readonly clearQueue = (): void => {
    this.commit(EMPTY_QUEUE);
    this.unload();
    this.setSleep(null);
    mediaSession.showPlaybackState('none');
  };

  /** `null` turns it off. */
  readonly setSleep = (choice: number | 'song' | null): void => {
    window.clearTimeout(this.sleepTimeout);
    if (typeof choice !== 'number') {
      this.state.set({ sleep: choice === 'song' ? { kind: 'song' } : null });
      return;
    }
    this.state.set({ sleep: sleepIn(choice, Date.now()) });
    // Backup: background pages may delay timers, but not the progress of the song
    this.sleepTimeout = window.setTimeout(() => this.checkSleep(), choice * 60_000);
  };

  readonly setVolume = (volume: number): void => {
    this.track.setVolume(volume);
  };

  /** Continues a song this device has not started yet from where another one left it. */
  readonly restorePosition = (seconds: number): void => {
    if (this.track.isWanted || this.state.get().quality !== null) return;
    this.restoredPosition = seconds;
    this.progress.set({
      currentTime: seconds,
      duration: this.currentSong?.duration ?? 0,
    });
  };

  private get queue(): QueueState {
    return this.state.get().queue;
  }

  private showMetadata(): void {
    const song = this.currentSong;
    mediaSession.showMetadata(song, (size) =>
      song && this.services ? this.services.coverUrl(song, size) : null,
    );
  }

  private commit(queue: QueueState): void {
    const isNewSong = currentOf(queue) !== this.currentSong;
    this.state.set({ queue });
    this.persist();
    this.prepareNext();
    if (!isNewSong) return;
    this.restoredPosition = 0;
    this.showMetadata();
  }

  /** Changes the queue and plays its current song. */
  private startWith(queue: QueueState, startAt = 0): void {
    const song = currentOf(queue);
    if (!song) return;
    this.dropExpiredSleep();
    this.commit(queue);
    this.restoredPosition = 0;
    if (this.track.start(song, startAt)) this.services?.scrobble(song, false);
  }

  private unload(): void {
    this.restoredPosition = 0;
    this.track.unload();
  }

  private persist(): void {
    const { queue, repeat } = this.state.get();
    writeStored(LAST_STATE_KEY, { ...queue, repeat });
  }

  private prepareNext(): void {
    const { queue, repeat } = this.state.get();
    const position = nextPosition(queue, repeat);
    const song = position === null ? null : songAt(queue, position);
    if (!song || song.id === this.preparedId || this.services?.quality() !== 'saver') return;
    this.preparedId = song.id;
    this.services.prepare(song);
  }

  /** Playing again after the timer went off must not stop right away. */
  private dropExpiredSleep(): void {
    if (isExpired(this.state.get().sleep, Date.now())) this.setSleep(null);
  }

  private checkSleep(): void {
    if (!isExpired(this.state.get().sleep, Date.now())) return;
    this.setSleep(null);
    this.pause();
  }

  private handleStatus(patch: Partial<TrackStatus>): void {
    this.state.set(patch);
    if (patch.isPlaying === undefined) return;
    mediaSession.showPlaybackState(patch.isPlaying ? 'playing' : 'paused');
    const { currentTime, duration } = this.progress.get();
    mediaSession.showPosition(currentTime, duration);
  }

  private handleProgress(progress: Progress): void {
    const previous = this.progress.get();
    this.progress.set(progress);
    // The system extrapolates while playing: tell it only about jumps and new durations
    const isJump = Math.abs(progress.currentTime - previous.currentTime) > 2;
    if (isJump || progress.duration !== previous.duration) {
      mediaSession.showPosition(progress.currentTime, progress.duration);
    }
    this.checkSleep();
  }

  private handleEnded(): void {
    const { queue, repeat, sleep } = this.state.get();
    const position = repeat === 'one' ? queue.pos : nextPosition(queue, repeat);
    if (sleep?.kind === 'song' || isExpired(sleep, Date.now())) {
      this.setSleep(null);
      this.unload();
      if (position !== null) this.commit(moveTo(queue, position));
      return;
    }
    if (position === null) this.track.pause();
    else this.jumpTo(position);
  }
}
