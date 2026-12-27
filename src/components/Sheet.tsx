import { useEffect, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';

interface SheetProps {
  title: string;
  onClose: () => void;
  /** Buttons next to the close one. */
  actions?: ReactNode;
  /** Replaces the visible title; `title` still names the dialog. */
  header?: ReactNode;
  children: ReactNode;
}

/** Modal that slides over the bottom on phones and is centered on larger screens. */
export function Sheet({ title, onClose, actions, header, children }: SheetProps) {
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const previous = document.activeElement;
    panelRef.current?.focus();
    return () => {
      if (previous instanceof HTMLElement) previous.focus({ preventScroll: true });
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.defaultPrevented) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center md:items-center">
      <button
        type="button"
        tabIndex={-1}
        aria-hidden="true"
        onClick={onClose}
        className="absolute inset-0 cursor-default bg-black/70 backdrop-blur-[2px] motion-safe:animate-fade-in"
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className="safe-bottom relative flex max-h-[85dvh] w-full max-w-lg flex-col rounded-t-2xl bg-surface shadow-2xl outline-none motion-safe:animate-sheet-in md:rounded-2xl md:motion-safe:animate-pop-in"
      >
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-white/10 px-5 py-4">
          {header ?? <h2 className="truncate text-lg font-bold">{title}</h2>}
          <div className="flex shrink-0 items-center gap-2">
            {actions}
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar"
              className="p-1.5 text-muted hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>
        <div className="min-h-0 overflow-y-auto px-3 py-3">{children}</div>
      </div>
    </div>
  );
}
