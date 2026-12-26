import { useSyncExternalStore } from 'react';
import { sleepLabel } from '../domain/sleep';
import { usePlayer } from './PlayerContext';

const TICK_MS = 10_000;

function subscribeToClock(onTick: () => void): () => void {
  const timer = window.setInterval(onTick, TICK_MS);
  return () => window.clearInterval(timer);
}

const now = () => Math.floor(Date.now() / TICK_MS) * TICK_MS;

/** What is left until the music stops, or null without a timer. */
export function useSleepLabel(): string | null {
  const { sleep } = usePlayer();
  const time = useSyncExternalStore(subscribeToClock, now);
  return sleep && sleepLabel(sleep, time);
}
