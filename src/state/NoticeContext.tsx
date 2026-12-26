import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';

const VISIBLE_MS = 3000;

const NotifyContext = createContext<((text: string) => void) | null>(null);
const NoticeContext = createContext<string | null>(null);

export function NoticeProvider({ children }: { children: ReactNode }) {
  const [notice, setNotice] = useState<{ text: string } | null>(null);

  useEffect(() => {
    if (!notice) return undefined;
    const timer = window.setTimeout(() => setNotice(null), VISIBLE_MS);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const notify = useCallback((text: string) => setNotice({ text }), []);
  return (
    <NotifyContext.Provider value={notify}>
      <NoticeContext.Provider value={notice?.text ?? null}>{children}</NoticeContext.Provider>
    </NotifyContext.Provider>
  );
}

/** Shows a short message to confirm an action or report that it failed. */
export function useNotify(): (text: string) => void {
  const notify = useContext(NotifyContext);
  if (!notify) throw new Error('useNotify debe usarse dentro de NoticeProvider');
  return notify;
}

export function useNotice(): string | null {
  return useContext(NoticeContext);
}
