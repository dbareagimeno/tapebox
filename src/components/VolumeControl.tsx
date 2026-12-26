import { Volume1, Volume2, VolumeX } from 'lucide-react';
import { useSettings } from '../state/SettingsContext';
import { Slider } from './PlayerControls';

/** Only for desktop: phones do not let web pages change the volume. */
export function VolumeControl() {
  const { volume, muted, update } = useSettings();
  const shown = muted ? 0 : volume;
  const AudibleIcon = shown < 0.5 ? Volume1 : Volume2;
  const Icon = shown === 0 ? VolumeX : AudibleIcon;
  return (
    <div className="flex items-center gap-1">
      <button
        type="button"
        onClick={() => update({ muted: !muted })}
        aria-label={muted ? 'Quitar silencio' : 'Silenciar'}
        className="p-2 text-muted transition hover:text-white"
      >
        <Icon className="h-5 w-5" />
      </button>
      <Slider
        label="Volumen"
        value={shown}
        max={1}
        step={0.01}
        onChange={(value) => update({ volume: value, muted: false })}
        valueText={`${Math.round(shown * 100)} %`}
        className="w-24"
      />
    </div>
  );
}
