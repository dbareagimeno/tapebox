import { useEffect, useRef } from 'react';
import { Loader2 } from 'lucide-react';
import { getLyrics } from '../api/media';
import { uniqueKeys } from '../domain/array';
import { activeLine, type Lyrics } from '../domain/lyrics';
import type { Song } from '../domain/types';
import { usePlaybackProgress, usePlayer } from '../state/PlayerContext';
import { useLoad } from '../state/useLoad';

function Message({ children }: { children: string }) {
  return (
    <div className="flex h-full items-center justify-center px-6 text-center text-sm text-muted">
      {children}
    </div>
  );
}

/** Lines may repeat, and never change order. */
const keysOf = (lyrics: Lyrics) =>
  uniqueKeys(lyrics.lines.map(({ time, text }) => ({ id: `${time ?? ''}|${text}` })));

/** Lines with times follow the song, and a tap on one goes there. */
function SyncedLines({ lyrics }: { lyrics: Lyrics }) {
  const { seek } = usePlayer();
  const { currentTime } = usePlaybackProgress();
  const active = activeLine(lyrics, currentTime);
  const listRef = useRef<HTMLDivElement>(null);
  const keys = keysOf(lyrics);

  useEffect(() => {
    const list = listRef.current;
    const line = list?.children[Math.max(0, active)];
    if (!list || !(line instanceof HTMLElement)) return;
    const top = line.offsetTop - list.clientHeight / 2 + line.clientHeight / 2;
    list.scrollTo({ top, behavior: 'smooth' });
  }, [active]);

  return (
    <div ref={listRef} className="no-scrollbar relative h-full space-y-1 overflow-y-auto py-[40%]">
      {lyrics.lines.map((line, index) => (
        <button
          key={keys[index]}
          type="button"
          onClick={() => line.time !== null && seek(line.time)}
          aria-current={index === active ? 'true' : undefined}
          className={`block w-full rounded-lg px-1 py-1 text-left text-[22px] leading-snug font-bold transition-colors duration-300 ${
            index === active ? 'text-white' : 'text-white/35 hover:text-white/60'
          }`}
        >
          {line.text || '♪'}
        </button>
      ))}
    </div>
  );
}

function PlainLines({ lyrics }: { lyrics: Lyrics }) {
  const keys = keysOf(lyrics);
  return (
    <div className="no-scrollbar h-full overflow-y-auto py-4">
      {lyrics.lines.map((line, index) => (
        <p
          key={keys[index]}
          className="min-h-[1.5em] text-lg leading-relaxed font-semibold text-white/85"
        >
          {line.text}
        </p>
      ))}
    </div>
  );
}

/** The lyrics of the song, in place of its cover. */
export function LyricsView({ song }: { song: Song }) {
  const { data, failed, reload } = useLoad(`lyrics:${song.id}`, (s) => getLyrics(s, song), {
    keep: true,
  });
  if (failed && data === undefined) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-4 text-sm text-muted">
        <p>No se pudo cargar la letra.</p>
        <button
          type="button"
          onClick={reload}
          className="rounded-full bg-white/10 px-5 py-2 font-semibold text-white"
        >
          Reintentar
        </button>
      </div>
    );
  }
  if (data === undefined) {
    return (
      <div className="flex h-full items-center justify-center text-muted">
        <Loader2 className="h-6 w-6 animate-spin" aria-label="Cargando la letra" />
      </div>
    );
  }
  if (data === null) return <Message>No hay letra disponible para esta canción.</Message>;
  return data.synced ? <SyncedLines lyrics={data} /> : <PlainLines lyrics={data} />;
}
