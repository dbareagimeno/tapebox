import { useEffect, useRef } from 'react';
import { useNavigation } from './NavigationContext';
import { usePlayerEngine } from './PlayerContext';
import { useSettings } from './SettingsContext';

const SEEK_STEP_S = 10;
const VOLUME_STEP = 0.05;

export const SHORTCUTS = [
  { keys: 'Espacio', action: 'Reproducir o pausar' },
  { keys: '← →', action: 'Retroceder o avanzar 10 segundos' },
  { keys: 'Mayús + ← →', action: 'Canción anterior o siguiente' },
  { keys: '↑ ↓', action: 'Subir o bajar el volumen' },
  { keys: 'M', action: 'Silenciar' },
  { keys: 'S', action: 'Aleatorio' },
  { keys: 'R', action: 'Repetir' },
  { keys: '/', action: 'Buscar' },
];

/** Whether the key belongs to what is focused. */
function isTaken(target: EventTarget | null, isKeyboardUser: boolean): boolean {
  if (!(target instanceof HTMLElement) || target === document.body) return false;
  if (target.matches('input:not([type=range]), textarea, select')) return true;
  // A click also leaves the focus on the button, but then space should pause the music
  return isKeyboardUser;
}

export function useKeyboardShortcuts(): void {
  const engine = usePlayerEngine();
  const { overlays, navigate } = useNavigation();
  const { volume, muted, update } = useSettings();
  // The full player is the only sheet where they make sense
  const isBlocked = overlays.some((overlay) => overlay !== 'player');
  const isKeyboardUser = useRef(false);

  useEffect(() => {
    const onPointerDown = () => {
      isKeyboardUser.current = false;
    };
    window.addEventListener('pointerdown', onPointerDown, true);
    return () => window.removeEventListener('pointerdown', onPointerDown, true);
  }, []);

  useEffect(() => {
    const changeVolume = (step: number) =>
      update({ volume: Math.min(1, Math.max(0, volume + step)), muted: false });
    const actions: Record<string, () => void> = {
      ' ': engine.togglePlay,
      ArrowLeft: () => engine.seek(engine.progress.get().currentTime - SEEK_STEP_S),
      ArrowRight: () => engine.seek(engine.progress.get().currentTime + SEEK_STEP_S),
      'Shift+ArrowLeft': engine.prev,
      'Shift+ArrowRight': engine.next,
      ArrowUp: () => changeVolume(VOLUME_STEP),
      ArrowDown: () => changeVolume(-VOLUME_STEP),
      m: () => update({ muted: !muted }),
      s: engine.toggleShuffle,
      r: engine.cycleRepeat,
      '/': () => navigate({ view: 'search' }),
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Tab') isKeyboardUser.current = true;
      if (event.ctrlKey || event.metaKey || event.altKey || event.defaultPrevented) return;
      if (isBlocked || isTaken(event.target, isKeyboardUser.current)) return;
      const isArrow = event.key.startsWith('Arrow');
      const key = isArrow && event.shiftKey ? `Shift+${event.key}` : event.key;
      const action = actions[isArrow ? key : key.toLowerCase()];
      if (!action) return;
      event.preventDefault();
      action();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [engine, navigate, isBlocked, volume, muted, update]);
}
