import { useState } from 'react';
import { CheckCircle2, Loader2, Plus, Send, Trash2 } from 'lucide-react';
import { AccountButton } from '../components/AccountButton';
import { AdminRequestsList } from '../components/AdminRequestsList';
import { Chips } from '../components/Chips';
import { RequestPlanCard } from '../components/RequestPlanCard';
import {
  countPendingRequests,
  type MusicRequestRecord,
  type RequestDraftRow,
} from '../domain/requests';
import { useMusicRequests, type DraftField } from '../state/useMusicRequests';

type Tab = 'new' | 'admin';

const INPUT =
  'w-full rounded-xl bg-black/40 px-3 py-2.5 text-sm text-white placeholder:text-muted/70 focus:ring-2 focus:ring-accent focus:outline-none';

function DraftRowFields({
  row,
  index,
  canRemove,
  onChange,
  onRemove,
}: {
  row: RequestDraftRow;
  index: number;
  canRemove: boolean;
  onChange: (field: DraftField, value: string) => void;
  onRemove: () => void;
}) {
  const num = index + 1;
  return (
    <div className="space-y-2 rounded-2xl bg-surface p-3.5">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold tracking-wider text-muted uppercase">
          Elemento {num}
        </span>
        {canRemove && (
          <button
            type="button"
            onClick={onRemove}
            aria-label={`Quitar elemento ${num}`}
            className="rounded-lg p-1 text-muted hover:bg-white/5 hover:text-red-400"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        )}
      </div>
      <div className="grid gap-2 sm:grid-cols-3">
        <input
          type="text"
          value={row.artista}
          onChange={(e) => onChange('artista', e.target.value)}
          aria-label={`Artista ${num}`}
          placeholder="Artista *"
          required={index === 0}
          className={INPUT}
        />
        <input
          type="text"
          value={row.album}
          onChange={(e) => onChange('album', e.target.value)}
          aria-label={`Álbum ${num}`}
          placeholder="Álbum (vacío = todo)"
          className={INPUT}
        />
        <input
          type="text"
          value={row.cancion}
          onChange={(e) => onChange('cancion', e.target.value)}
          aria-label={`Canción ${num}`}
          placeholder="Canción (vacío = todo)"
          className={INPUT}
        />
      </div>
    </div>
  );
}

function CreatedNotice({
  record,
  onDismiss,
}: {
  record: MusicRequestRecord;
  onDismiss: () => void;
}) {
  return (
    <section className="space-y-3 rounded-2xl border border-accent/30 bg-surface p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-accent">
          <CheckCircle2 className="h-5 w-5 shrink-0" />
          <h2 className="text-base font-bold">
            Pedido #{record.request_id} pendiente de autorización
          </h2>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          className="text-xs font-semibold text-muted hover:text-white"
        >
          Cerrar
        </button>
      </div>
      <RequestPlanCard plan={record.plan} />
    </section>
  );
}

export function RequestsView() {
  const {
    isAdmin,
    rows,
    addRow,
    updateRow,
    removeRow,
    submitting,
    submitError,
    lastCreated,
    clearCreated,
    submit,
    admin,
  } = useMusicRequests();
  const [tab, setTab] = useState<Tab>('new');

  const pendingCount = countPendingRequests(admin.requests);
  const tabs: { id: Tab; label: string }[] = [
    { id: 'new', label: 'Nuevo pedido' },
    {
      id: 'admin',
      label: pendingCount > 0 ? `Pendientes (${pendingCount})` : 'Pendientes',
    },
  ];

  return (
    <div className="mx-auto max-w-4xl space-y-5 px-4 pt-4 pb-8">
      <header className="flex items-center justify-between pt-1">
        <h1 className="text-2xl font-bold tracking-tight">Pedir música</h1>
        <AccountButton />
      </header>

      {isAdmin && <Chips options={tabs} selected={tab} onSelect={setTab} />}

      {tab === 'new' ? (
        <div className="space-y-5">
          <p className="text-sm text-muted">
            Indica un artista y, si quieres acotar, un álbum o una canción. Lo que dejes vacío
            pedirá todo lo disponible; el administrador revisará el pedido antes de descargarlo.
          </p>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void submit();
            }}
            className="space-y-3"
          >
            {rows.map((row, index) => (
              <DraftRowFields
                key={row.id}
                row={row}
                index={index}
                canRemove={rows.length > 1}
                onChange={(field, value) => updateRow(row.id, field, value)}
                onRemove={() => removeRow(row.id)}
              />
            ))}

            {submitError && (
              <p
                role="alert"
                className="rounded-xl bg-red-500/15 px-3.5 py-2.5 text-sm text-red-300"
              >
                {submitError}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={addRow}
                disabled={submitting}
                className="inline-flex items-center gap-2 rounded-full bg-surface px-4 py-2.5 text-sm font-semibold text-white hover:bg-surface-hover disabled:opacity-50"
              >
                <Plus className="h-4 w-4" />
                Añadir artista
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-bg transition-colors hover:bg-accent-hover disabled:opacity-50"
              >
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
                {submitting ? 'Resolviendo plan…' : 'Enviar pedido'}
              </button>
            </div>
          </form>

          {lastCreated && <CreatedNotice record={lastCreated} onDismiss={clearCreated} />}
        </div>
      ) : (
        <AdminRequestsList
          requests={admin.requests}
          loading={admin.loading}
          error={admin.error}
          authorizingId={admin.authorizingId}
          downloads={admin.downloads}
          onRefresh={admin.refresh}
          onAuthorize={(id) => void admin.authorize(id)}
        />
      )}
    </div>
  );
}
