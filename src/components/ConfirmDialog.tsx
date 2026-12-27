import { useEffect, useRef } from 'react';
import { useNavigation, type ConfirmRequest } from '../state/NavigationContext';
import { Sheet } from './Sheet';

/** Asks before something that cannot be undone, in the style of the app. */
export function ConfirmDialog({ request }: { request: ConfirmRequest }) {
  const { overlays, closeOverlay, closeOverlays } = useNavigation();
  const isConfirmed = useRef(false);
  const { onConfirm } = request;
  // Once closed: going back twice at the same time would lose the second one
  useEffect(
    () => () => {
      if (isConfirmed.current) onConfirm?.();
    },
    [onConfirm],
  );
  const cancel = () => closeOverlay('confirm');
  const confirm = () => {
    const { alsoClose } = request;
    isConfirmed.current = true;
    if (alsoClose && overlays.at(-2) === alsoClose) closeOverlays(2);
    else cancel();
  };

  return (
    <Sheet title={request.title} onClose={cancel}>
      {request.message && <p className="px-2 pb-5 text-[15px] text-white/80">{request.message}</p>}
      <div className="flex justify-end gap-2 px-2 pb-1">
        <button
          type="button"
          onClick={cancel}
          className="rounded-full bg-white/10 px-5 py-2.5 text-sm font-semibold hover:bg-white/15"
        >
          Cancelar
        </button>
        <button
          type="button"
          onClick={confirm}
          className="rounded-full bg-red-500 px-5 py-2.5 text-sm font-bold text-white hover:bg-red-400"
        >
          {request.confirmLabel}
        </button>
      </div>
    </Sheet>
  );
}
