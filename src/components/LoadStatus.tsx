import { ArrowLeft, Loader2 } from 'lucide-react';

export function LoadError({ onRetry }: { onRetry: () => void }) {
  return (
    <div role="alert" className="py-12 text-center">
      <p className="text-sm text-muted">No se pudo cargar. Comprueba la conexión.</p>
      <button
        type="button"
        onClick={onRetry}
        className="mt-4 rounded-full bg-white/10 px-5 py-2.5 text-sm font-semibold hover:bg-white/15"
      >
        Reintentar
      </button>
    </div>
  );
}

export function LoadStatus({ failed, onRetry }: { failed: boolean; onRetry: () => void }) {
  if (failed) return <LoadError onRetry={onRetry} />;
  return (
    <div className="flex justify-center py-12 text-muted">
      <Loader2 className="h-6 w-6 animate-spin" />
    </div>
  );
}

/** Loading or error state of a detail view, always with a way back. */
export function DetailStatus({
  failed,
  onRetry,
  onBack,
}: {
  failed: boolean;
  onRetry: () => void;
  onBack: () => void;
}) {
  return (
    <div className="px-4 pt-3">
      <button
        type="button"
        onClick={onBack}
        aria-label="Volver"
        className="-ml-2 rounded-full p-2 text-white/90 hover:bg-white/10"
      >
        <ArrowLeft className="h-6 w-6" />
      </button>
      {failed ? (
        <LoadError onRetry={onRetry} />
      ) : (
        <div className="mt-4 h-64 animate-pulse rounded-xl bg-white/5" />
      )}
    </div>
  );
}
