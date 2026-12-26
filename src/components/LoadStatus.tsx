import { ArrowLeft, Loader2 } from 'lucide-react';

export function LoadError({ onRetry }: { onRetry: () => void }) {
  return (
    <div role="alert" className="py-12 text-center">
      <p className="text-sm text-[#a7a7a7]">No se pudo cargar. Comprueba la conexión.</p>
      <button
        type="button"
        onClick={onRetry}
        className="mt-4 px-5 py-2.5 rounded-full bg-white/10 hover:bg-white/15 text-sm font-semibold"
      >
        Reintentar
      </button>
    </div>
  );
}

export function LoadStatus({ failed, onRetry }: { failed: boolean; onRetry: () => void }) {
  if (failed) return <LoadError onRetry={onRetry} />;
  return (
    <div className="flex justify-center py-12 text-[#a7a7a7]">
      <Loader2 className="w-6 h-6 animate-spin" />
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
        className="p-2 -ml-2 rounded-full text-white/90 hover:bg-white/10"
      >
        <ArrowLeft className="w-6 h-6" />
      </button>
      {failed ? (
        <LoadError onRetry={onRetry} />
      ) : (
        <div className="h-64 rounded-xl bg-white/5 animate-pulse mt-4" />
      )}
    </div>
  );
}
