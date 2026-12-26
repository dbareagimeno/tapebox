import { Check, Moon, MoonStar, TimerOff } from 'lucide-react';
import { SLEEP_MINUTES } from '../domain/sleep';
import { useNavigation } from '../state/NavigationContext';
import { usePlayerEngine } from '../state/PlayerContext';
import { useSleepLabel } from '../state/useSleepLabel';
import { MenuItem } from './MenuItem';
import { Sheet } from './Sheet';

/** Stops the music later, for falling asleep with it. */
export function SleepSheet() {
  const { closeOverlay } = useNavigation();
  const { setSleep } = usePlayerEngine();
  const label = useSleepLabel();
  const close = () => closeOverlay('sleep');
  const choose = (choice: number | 'song' | null) => () => {
    setSleep(choice);
    close();
  };

  return (
    <Sheet title="Apagar la música" onClose={close}>
      {label && (
        <p className="flex items-center gap-2 px-2 py-2 text-sm text-accent">
          <Check className="h-4 w-4" />
          {label}
        </p>
      )}
      {SLEEP_MINUTES.map((minutes) => (
        <MenuItem key={minutes} icon={Moon} onClick={choose(minutes)}>
          En {minutes} minutos
        </MenuItem>
      ))}
      <MenuItem icon={MoonStar} onClick={choose('song')}>
        Al acabar la canción
      </MenuItem>
      {label && (
        <MenuItem icon={TimerOff} onClick={choose(null)}>
          Desactivar
        </MenuItem>
      )}
    </Sheet>
  );
}
