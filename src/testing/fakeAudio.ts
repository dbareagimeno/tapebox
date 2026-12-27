/**
 * jsdom does not play anything. This element keeps just the state the player
 * reads, and emits its events in the same order as browsers.
 */
export class FakeAudio extends EventTarget {
  src = '';
  volume = 1;
  paused = true;
  ended = false;
  seeking = false;
  error: object | null = null;
  readyState = 4;
  duration = 100;
  currentTime = 0;
  /** Up to where the browser says it can seek. */
  seekableEnd = 100;
  /** Every source that was loaded, in order. */
  readonly loaded: string[] = [];
  playError: DOMException | null = null;

  get seekable(): { length: number; end: () => number } {
    return { length: 1, end: () => this.seekableEnd };
  }

  get element(): HTMLAudioElement {
    return this as unknown as HTMLAudioElement;
  }

  removeAttribute(): void {
    this.src = '';
  }

  load(): void {
    Object.assign(this, { paused: true, ended: false, currentTime: 0, error: null });
    if (this.src) this.loaded.push(this.src);
  }

  play(): Promise<void> {
    if (this.playError) return Promise.reject(this.playError);
    Object.assign(this, { paused: false, ended: false });
    this.fire('play');
    return Promise.resolve();
  }

  pause(): void {
    if (this.paused) return;
    this.paused = true;
    this.fire('pause');
  }

  fire(name: string): void {
    this.dispatchEvent(new Event(name));
  }

  /** The server answers with a whole file. */
  receive(): void {
    this.answer(100, 100);
  }

  /** The server answers while it is still transcoding, as each browser sees it. */
  receiveUnfinished(browser: 'safari' | 'chrome'): void {
    if (browser === 'safari') this.answer(Infinity, Infinity);
    else this.answer(100, 0);
  }

  private answer(duration: number, seekableEnd: number): void {
    Object.assign(this, { duration, seekableEnd });
    this.fire('loadedmetadata');
    this.fire('playing');
  }

  playTo(time: number): void {
    this.currentTime = time;
    this.fire('timeupdate');
  }

  finish(): void {
    Object.assign(this, { ended: true, paused: true });
    this.fire('ended');
  }

  fail(code = 2): void {
    Object.assign(this, { error: { code }, paused: true });
    this.fire('error');
    this.fire('pause');
  }
}
