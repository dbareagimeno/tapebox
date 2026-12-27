interface LyricLine {
  /** Seconds from the start; null in lyrics without times. */
  time: number | null;
  text: string;
}

export interface Lyrics {
  /** Every line has a time, in order. */
  synced: boolean;
  lines: LyricLine[];
}

/** As OpenSubsonic sends them, with times in milliseconds. */
export interface StructuredLyrics {
  synced: boolean;
  /** Positive means the lines appear sooner. */
  offset?: number;
  line?: { start?: number; value: string }[];
}

const LRC_TIME = /\[(\d{1,3}):(\d{1,2}(?:[.:]\d{1,3})?)\]/g;

const hasText = (lines: LyricLine[]) => lines.some((line) => line.text.trim() !== '');

/** Without the blank lines at the beginning and at the end. */
function trimBlank(lines: LyricLine[]): LyricLine[] {
  const isBlank = (line: LyricLine) => line.text.trim() === '';
  const first = lines.findIndex((line) => !isBlank(line));
  const last = lines.length - [...lines].reverse().findIndex((line) => !isBlank(line));
  return lines.slice(first, last);
}

/** The lyrics of a song, preferring those with times. */
export function fromStructured(list: StructuredLyrics[]): Lyrics | null {
  const usable = list.filter((lyrics) => lyrics.line && hasText(lyrics.line.map(toPlainLine)));
  const chosen = usable.find((lyrics) => lyrics.synced) ?? usable[0];
  const lines = chosen?.line ?? [];
  if (!chosen || lines.length === 0) return null;
  const synced = chosen.synced && lines.every((line) => line.start !== undefined);
  if (!synced) return { synced: false, lines: trimBlank(lines.map(toPlainLine)) };
  const offset = chosen.offset ?? 0;
  return {
    synced: true,
    lines: lines
      .map((line) => ({ time: Math.max(0, ((line.start ?? 0) - offset) / 1000), text: line.value }))
      .sort((a, b) => a.time - b.time),
  };
}

function toPlainLine(line: { value: string }): LyricLine {
  return { time: null, text: line.value };
}

/** Each time tag of an LRC line gives a line of its own. */
function parseLrcLine(raw: string): LyricLine[] {
  const text = raw.replace(LRC_TIME, '').trim();
  return [...raw.matchAll(LRC_TIME)].map(([, minutes = '0', seconds = '0']) => ({
    time: Number(minutes) * 60 + Number(seconds.replace(':', '.')),
    text,
  }));
}

/** Plain text, which may be in LRC format: "[01:02.50] Words". */
export function fromText(text: string): Lyrics | null {
  const raw = text.split(/\r?\n/);
  const timed = raw.flatMap(parseLrcLine);
  if (timed.length > 0 && hasText(timed)) {
    timed.sort((a, b) => (a.time ?? 0) - (b.time ?? 0));
    return { synced: true, lines: timed };
  }
  const lines = raw.map((line) => ({ time: null, text: line.trim() }));
  return hasText(lines) ? { synced: false, lines: trimBlank(lines) } : null;
}

/** The line being sung at `time`: the last one that has started, or -1. */
export function activeLine(lyrics: Lyrics, time: number): number {
  if (!lyrics.synced) return -1;
  const next = lyrics.lines.findIndex((line) => (line.time ?? 0) > time);
  return next === -1 ? lyrics.lines.length - 1 : next - 1;
}
