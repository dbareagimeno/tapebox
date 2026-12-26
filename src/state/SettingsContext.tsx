import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import type { QualitySetting } from '../domain/quality';
import { isCellular } from '../platform/connection';
import { readStored, writeStored } from '../platform/storage';

const STORAGE_KEY = 'tapebox.settings';

export interface Settings {
  quality: QualitySetting;
  /** 0 to 1. Phones ignore it and use their own buttons. */
  volume: number;
  muted: boolean;
}

interface SettingsContextValue extends Settings {
  /** Whether the `auto` quality can work in this browser. */
  canDetectCellular: boolean;
  update: (patch: Partial<Settings>) => void;
}

const SettingsContext = createContext<SettingsContextValue | null>(null);

const QUALITIES: unknown[] = ['original', 'saver', 'auto'] satisfies QualitySetting[];

function loadSettings(canDetectCellular: boolean): Settings {
  const stored = readStored(STORAGE_KEY) as Partial<Settings> | null;
  const { quality, volume, muted } = stored ?? {};
  // Without knowing the connection, saving data must be the user's decision
  const defaultQuality = canDetectCellular ? 'auto' : 'original';
  return {
    quality: quality && QUALITIES.includes(quality) ? quality : defaultQuality,
    volume: typeof volume === 'number' && volume >= 0 && volume <= 1 ? volume : 1,
    muted: muted === true,
  };
}

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [canDetectCellular] = useState(() => isCellular() !== null);
  const [settings, setSettings] = useState(() => loadSettings(canDetectCellular));

  const update = useCallback((patch: Partial<Settings>) => {
    setSettings((previous) => {
      const next = { ...previous, ...patch };
      writeStored(STORAGE_KEY, next);
      return next;
    });
  }, []);

  const value = useMemo(
    () => ({ ...settings, canDetectCellular, update }),
    [settings, canDetectCellular, update],
  );
  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings(): SettingsContextValue {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error('useSettings debe usarse dentro de SettingsProvider');
  return ctx;
}
