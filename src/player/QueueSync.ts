import { queueSongs, type QueueState } from '../domain/queue';
import { compareQueues, resumePoint, type RemoteQueue } from '../domain/remoteQueue';
import type { PlayerEngine } from './PlayerEngine';

const SAVE_DELAY_MS = 1500;
const SAVE_EVERY_MS = 30_000;
/**
 * Phones freeze the page once the music stops. What could not be saved by then
 * must not overwrite, hours later, what was played elsewhere meanwhile.
 */
const STALE_AFTER_MS = 10_000;

export interface QueueStorage {
  load: () => Promise<RemoteQueue | null>;
  save: (queue: RemoteQueue) => Promise<void>;
}

const keyOf = (remote: RemoteQueue) =>
  JSON.stringify([remote.index, remote.songs.map((song) => song.id)]);

/**
 * Keeps the playback of this device on the server and reports when another one
 * left something different. It never saves until the user does something here,
 * so opening the app does not overwrite what is playing elsewhere, and it never
 * changes the queue by itself.
 */
export class QueueSync {
  private readonly engine: PlayerEngine;
  private readonly storage: QueueStorage;
  private readonly onOffer: (remote: RemoteQueue | null) => void;
  private lastQueue: QueueState;
  private wasPlaying = false;
  private touched = false;
  private dirty = false;
  private savedAt = 0;
  private changedAt = 0;
  private timer: number | undefined;
  private dismissedKey: string | null = null;
  private stopped = true;

  constructor(
    engine: PlayerEngine,
    storage: QueueStorage,
    onOffer: (remote: RemoteQueue | null) => void,
  ) {
    this.engine = engine;
    this.storage = storage;
    this.onOffer = onOffer;
    this.lastQueue = engine.state.get().queue;
  }

  /** Works until the returned function is called. */
  start(): () => void {
    this.stopped = false;
    const unsubscribe = [
      this.engine.state.subscribe(() => this.handleState()),
      this.engine.progress.subscribe(() => this.handleProgress()),
    ];
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') this.saveBeforeHiding();
      else this.catchUp();
    };
    document.addEventListener('visibilitychange', onVisibility);
    void this.check();
    return () => {
      this.stopped = true;
      window.clearTimeout(this.timer);
      unsubscribe.forEach((stop) => stop());
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }

  dismiss(remote: RemoteQueue): void {
    this.dismissedKey = keyOf(remote);
    this.onOffer(null);
  }

  private saveBeforeHiding(): void {
    if (this.touched && this.wasPlaying) this.markChanged();
    if (!this.dropStale()) this.flush();
  }

  /** The user is back, perhaps after using another device. */
  private catchUp(): void {
    this.dropStale();
    void this.check();
  }

  private markChanged(): void {
    this.dirty = true;
    this.changedAt = Date.now();
  }

  private dropStale(): boolean {
    if (!this.dirty || Date.now() - this.changedAt < STALE_AFTER_MS) return false;
    window.clearTimeout(this.timer);
    this.dirty = false;
    return true;
  }

  private async check(): Promise<void> {
    // With something pending to save, this device is the one that is up to date
    if (this.dirty || this.wasPlaying) return;
    let remote: RemoteQueue | null;
    try {
      remote = await this.storage.load();
    } catch {
      return;
    }
    if (this.isBusy() || !remote) return;
    const { queue } = this.engine.state.get();
    const local = { songs: queueSongs(queue), index: queue.pos };
    const result = compareQueues(local, remote);
    if (result === 'same') this.engine.restorePosition(resumePoint(remote));
    this.onOffer(result === 'other' && keyOf(remote) !== this.dismissedKey ? remote : null);
  }

  /** Whether the user did something here while the server was answering. */
  private isBusy(): boolean {
    return this.stopped || this.dirty || this.wasPlaying;
  }

  private handleState(): void {
    const { queue, isPlaying } = this.engine.state.get();
    if (queue === this.lastQueue && isPlaying === this.wasPlaying) return;
    this.lastQueue = queue;
    this.wasPlaying = isPlaying;
    this.touched = true;
    this.markChanged();
    this.onOffer(null);
    window.clearTimeout(this.timer);
    if (document.visibilityState === 'hidden') {
      // Timers may never run. The position of a new song is only known after this event.
      queueMicrotask(() => this.flush());
      return;
    }
    this.timer = window.setTimeout(() => {
      if (this.dropStale()) void this.check();
      else this.flush();
    }, SAVE_DELAY_MS);
  }

  private handleProgress(): void {
    if (!this.touched || !this.wasPlaying) return;
    if (Date.now() - this.savedAt < SAVE_EVERY_MS) return;
    this.markChanged();
    this.flush();
  }

  private flush(): void {
    if (!this.dirty || this.stopped) return;
    window.clearTimeout(this.timer);
    this.dirty = false;
    this.savedAt = Date.now();
    const { queue } = this.engine.state.get();
    const position = this.engine.progress.get().currentTime;
    this.storage.save({ songs: queueSongs(queue), index: queue.pos, position }).catch(() => {
      this.dirty = true; // retried with the next change
    });
  }
}
