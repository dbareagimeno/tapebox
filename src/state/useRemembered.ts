import { useCallback, useState } from 'react';
import { recall, remember } from './loadCache';

/** Like useState, but the view finds the same value when it is opened again. */
export function useRemembered<T>(key: string, initial: T) {
  const [value, setValue] = useState(() => (recall(key) as T | undefined) ?? initial);
  const change = useCallback(
    (next: T) => {
      remember(key, next);
      setValue(next);
    },
    [key],
  );
  return [value, change] as const;
}
