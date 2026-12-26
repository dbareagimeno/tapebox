export type SleepTimer = { kind: 'time'; at: number } | { kind: 'song' };

export const SLEEP_MINUTES = [15, 30, 60] as const;

export function sleepIn(minutes: number, now: number): SleepTimer {
  return { kind: 'time', at: now + minutes * 60_000 };
}

export function isExpired(timer: SleepTimer | null, now: number): boolean {
  return timer?.kind === 'time' && now >= timer.at;
}

export function sleepLabel(timer: SleepTimer, now: number): string {
  if (timer.kind === 'song') return 'Al acabar la canción';
  return `Quedan ${Math.max(1, Math.round((timer.at - now) / 60_000))} min`;
}
