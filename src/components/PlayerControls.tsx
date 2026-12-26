import {
  Loader2,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
} from 'lucide-react';
import { formatTime } from '../domain/format';
import { usePlaybackProgress, usePlayer } from '../state/PlayerContext';

const REPEAT_LABEL = {
  off: 'Repetir',
  all: 'Repetir: toda la cola',
  one: 'Repetir: esta canción',
};

function PlayIcon({ className }: { className: string }) {
  const { isPlaying, isBuffering } = usePlayer();
  if (isBuffering) return <Loader2 className={`${className} animate-spin`} />;
  if (isPlaying) return <Pause className={`${className} fill-current`} />;
  return <Play className={`${className} fill-current`} />;
}

export function PlayButton({ className, iconClass }: { className: string; iconClass: string }) {
  const { isPlaying, togglePlay } = usePlayer();
  return (
    <button
      type="button"
      onClick={togglePlay}
      aria-label={isPlaying ? 'Pausar' : 'Reproducir'}
      className={className}
    >
      <PlayIcon className={iconClass} />
    </button>
  );
}

const SIZES = {
  small: {
    row: 'justify-center gap-5',
    side: 'w-4 h-4',
    skip: 'w-5 h-5',
    play: 'w-9 h-9 hover:scale-105',
    playIcon: 'w-4 h-4',
  },
  large: {
    row: 'justify-between',
    side: 'w-6 h-6',
    skip: 'w-9 h-9',
    play: 'w-18 h-18 shadow-lg active:scale-95',
    playIcon: 'w-8 h-8',
  },
};

export function Transport({ size }: { size: keyof typeof SIZES }) {
  const { shuffle, repeat, next, prev, toggleShuffle, cycleRepeat } = usePlayer();
  const style = SIZES[size];
  const RepeatIcon = repeat === 'one' ? Repeat1 : Repeat;
  const toggle = (active: boolean) =>
    `p-2 transition active:scale-90 ${active ? 'text-accent' : 'text-muted hover:text-white'}`;
  const skip = 'p-2 text-white transition active:scale-90';

  return (
    <div className={`flex items-center ${style.row}`}>
      <button
        type="button"
        onClick={toggleShuffle}
        aria-label="Aleatorio"
        aria-pressed={shuffle}
        className={toggle(shuffle)}
      >
        <Shuffle className={style.side} />
      </button>
      <button type="button" onClick={prev} aria-label="Anterior" className={skip}>
        <SkipBack className={`${style.skip} fill-current`} />
      </button>
      <PlayButton
        className={`flex items-center justify-center rounded-full bg-white text-bg transition ${style.play}`}
        iconClass={style.playIcon}
      />
      <button type="button" onClick={next} aria-label="Siguiente" className={skip}>
        <SkipForward className={`${style.skip} fill-current`} />
      </button>
      <button
        type="button"
        onClick={cycleRepeat}
        aria-label={REPEAT_LABEL[repeat]}
        className={toggle(repeat !== 'off')}
      >
        <RepeatIcon className={style.side} />
      </button>
    </div>
  );
}

/** Slider drawn as a thin line, filled up to its value. */
export function Slider({
  label,
  value,
  max,
  step,
  onChange,
  valueText,
  className = '',
}: {
  label: string;
  value: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
  valueText: string;
  className?: string;
}) {
  const percent = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  return (
    <input
      type="range"
      min={0}
      max={max || 1}
      step={step}
      value={Math.min(value, max || 1)}
      onChange={(e) => onChange(Number(e.target.value))}
      aria-label={label}
      aria-valuetext={valueText}
      className={`seek-slider block h-1 rounded-full ${className}`}
      style={{
        background: `linear-gradient(to right, #ffffff ${percent}%, rgba(255,255,255,0.22) ${percent}%)`,
      }}
    />
  );
}

export function SeekSlider({ className }: { className?: string }) {
  const { seek } = usePlayer();
  const { currentTime, duration } = usePlaybackProgress();
  return (
    <Slider
      label="Progreso de reproducción"
      value={currentTime}
      max={duration}
      step={0.5}
      onChange={seek}
      valueText={`${formatTime(currentTime)} de ${formatTime(duration)}`}
      {...(className && { className })}
    />
  );
}
