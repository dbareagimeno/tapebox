import { useAuth } from '../state/AuthContext';
import { useNavigation } from '../state/NavigationContext';

/** Opens the settings and the account. On larger screens, the sidebar does. */
export function AccountButton() {
  const { session } = useAuth();
  const { openOverlay } = useNavigation();
  return (
    <button
      type="button"
      onClick={() => openOverlay('settings')}
      aria-label="Ajustes"
      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent text-sm font-bold text-bg uppercase md:hidden"
    >
      {(session?.name || session?.username || '?').slice(0, 1)}
    </button>
  );
}
