/** The `md` of Tailwind, in the same unit, so both always agree. */
const DESKTOP = '(min-width: 48rem)';

/** null where there is no screen to ask about, as in some tests. */
function desktopQuery(): MediaQueryList | null {
  const view = window as { matchMedia?: Window['matchMedia'] };
  return view.matchMedia?.(DESKTOP) ?? null;
}

export const isDesktop = (): boolean => desktopQuery()?.matches ?? false;

/** Tells when it changes, until the returned function is called. */
export function onDesktopChange(onChange: () => void): () => void {
  const query = desktopQuery();
  query?.addEventListener('change', onChange);
  return () => query?.removeEventListener('change', onChange);
}
