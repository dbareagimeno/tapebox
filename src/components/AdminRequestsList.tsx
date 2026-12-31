import { CheckCircle2, Clock, Download, Loader2, RefreshCw } from 'lucide-react';
import { songsLabel } from '../domain/format';
import {
  describeRequestItem,
  isPendingRequest,
  type DownloadResult,
  type MusicRequestRecord,
} from '../domain/requests';
import { useNavigation } from '../state/NavigationContext';
import { DownloadResultCard, RequestPlanCard } from './RequestPlanCard';

interface Props {
  requests: MusicRequestRecord[];
  loading: boolean;
  error: string | null;
  authorizingId: string | null;
  downloads: Record<string, DownloadResult>;
  onRefresh: () => void;
  onAuthorize: (requestId: string) => void;
}

function RequestItemCard({
  record,
  busy,
  download,
  onAuthorize,
}: {
  record: MusicRequestRecord;
  busy: boolean;
  download?: DownloadResult;
  onAuthorize: () => void;
}) {
  const pending = isPendingRequest(record);
  return (
    <article className="rounded-2xl bg-surface p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs text-muted">#{record.request_id}</span>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                pending ? 'bg-amber-500/15 text-amber-300' : 'bg-accent/15 text-accent'
              }`}
            >
              {pending ? (
                <Clock className="h-3.5 w-3.5" />
              ) : (
                <CheckCircle2 className="h-3.5 w-3.5" />
              )}
              {pending ? 'Pendiente' : 'Autorizado'}
            </span>
          </div>
          <ul className="space-y-0.5 text-sm font-semibold">
            {record.items.map((item, idx) => (
              <li key={`${item.artista}-${idx}`}>{describeRequestItem(item)}</li>
            ))}
          </ul>
          <p className="text-xs text-muted">
            {songsLabel(record.plan.total_tracks)} · {record.plan.to_download} a descargar
          </p>
        </div>
        {pending && (
          <button
            type="button"
            disabled={busy}
            onClick={onAuthorize}
            className="inline-flex items-center gap-2 rounded-full bg-accent px-4 py-2 text-sm font-semibold text-bg transition-colors hover:bg-accent-hover disabled:opacity-50"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
            {busy ? 'Descargando…' : 'Autorizar'}
          </button>
        )}
      </div>

      <details className="mt-3">
        <summary className="cursor-pointer text-xs font-semibold text-muted hover:text-white">
          Ver plan de pistas
        </summary>
        <div className="mt-3">
          <RequestPlanCard plan={record.plan} />
        </div>
      </details>

      {download && <DownloadResultCard result={download} />}
    </article>
  );
}

export function AdminRequestsList({
  requests,
  loading,
  error,
  authorizingId,
  downloads,
  onRefresh,
  onAuthorize,
}: Props) {
  const { openConfirm } = useNavigation();

  const askAuthorize = (record: MusicRequestRecord) => {
    const summary = record.items.map(describeRequestItem).join(', ');
    openConfirm({
      title: `¿Autorizar pedido #${record.request_id}?`,
      message: `${summary} (${record.plan.to_download} pistas a descargar).`,
      confirmLabel: 'Autorizar y descargar',
      onConfirm: () => onAuthorize(record.request_id),
    });
  };

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold">Pedidos registrados</h2>
        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-full bg-surface px-3 py-1.5 text-xs font-semibold text-muted hover:bg-surface-hover hover:text-white disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Actualizar
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-red-500/15 px-4 py-3 text-sm text-red-300"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={onRefresh}
            className="rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-white hover:bg-white/20"
          >
            Reintentar
          </button>
        </div>
      )}
      {loading && requests.length === 0 && (
        <div className="flex justify-center py-10 text-muted">
          <Loader2 className="h-6 w-6 animate-spin" />
        </div>
      )}
      {!loading && !error && requests.length === 0 && (
        <p className="rounded-2xl bg-surface px-4 py-10 text-center text-sm text-muted">
          No hay pedidos pendientes de autorización.
        </p>
      )}
      <div className="space-y-3">
        {requests.map((record) => (
          <RequestItemCard
            key={record.request_id}
            record={record}
            busy={authorizingId === record.request_id}
            download={downloads[record.request_id]}
            onAuthorize={() => askAuthorize(record)}
          />
        ))}
      </div>
    </section>
  );
}
