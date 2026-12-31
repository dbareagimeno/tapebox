import { useCallback, useEffect, useRef, useState } from 'react';
import { authorizeMusicRequest, createMusicRequest, listMusicRequests } from '../api/requests';
import {
  buildRequestItems,
  createEmptyRow,
  type DownloadResult,
  type MusicRequestRecord,
  type RequestDraftRow,
} from '../domain/requests';
import { useAuth } from './AuthContext';
import { useNotify } from './NoticeContext';

export type DraftField = 'artista' | 'album' | 'cancion';

function errorMessage(err: unknown, fallback: string): string {
  return err instanceof Error && err.message ? err.message : fallback;
}

function useDraftRows() {
  const nextId = useRef(2);
  const [rows, setRows] = useState<RequestDraftRow[]>(() => [createEmptyRow(1)]);

  const addRow = useCallback(() => {
    const id = nextId.current;
    nextId.current += 1;
    setRows((prev) => [...prev, createEmptyRow(id)]);
  }, []);

  const updateRow = useCallback((id: number, field: DraftField, value: string) => {
    setRows((prev) => prev.map((row) => (row.id === id ? { ...row, [field]: value } : row)));
  }, []);

  const removeRow = useCallback((id: number) => {
    setRows((prev) => {
      const next = prev.filter((row) => row.id !== id);
      return next.length > 0 ? next : [createEmptyRow(nextId.current++)];
    });
  }, []);

  const resetRows = useCallback(() => {
    const id = nextId.current;
    nextId.current += 1;
    setRows([createEmptyRow(id)]);
  }, []);

  return { rows, addRow, updateRow, removeRow, resetRows };
}

function useAdminRequests(isAdmin: boolean) {
  const notify = useNotify();
  const [requests, setRequests] = useState<MusicRequestRecord[]>([]);
  const [loading, setLoading] = useState(isAdmin);
  const [error, setError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);
  const [authorizingId, setAuthorizingId] = useState<string | null>(null);
  const [downloads, setDownloads] = useState<Record<string, DownloadResult>>({});

  const refresh = useCallback(() => {
    if (!isAdmin) return;
    setLoading(true);
    setError(null);
    setReloadTick((tick) => tick + 1);
  }, [isAdmin]);

  useEffect(() => {
    if (!isAdmin) return undefined;
    const controller = new AbortController();
    void listMusicRequests(controller.signal)
      .then((list) => {
        setRequests(list);
        setError(null);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setError(errorMessage(err, 'No se pudieron cargar los pedidos.'));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [isAdmin, reloadTick]);

  const authorize = useCallback(
    async (requestId: string) => {
      setAuthorizingId(requestId);
      setError(null);
      try {
        const result = await authorizeMusicRequest(requestId);
        setDownloads((prev) => ({ ...prev, [requestId]: result }));
        setRequests((prev) =>
          prev.map((req) =>
            req.request_id === requestId ? { ...req, status: 'authorized' } : req,
          ),
        );
        notify('Pedido autorizado y descargado');
      } catch (err) {
        const message = errorMessage(err, 'No se pudo autorizar el pedido.');
        setError(message);
        notify(message);
      } finally {
        setAuthorizingId(null);
      }
    },
    [notify],
  );

  return { requests, loading, error, authorizingId, downloads, refresh, authorize };
}

export function useMusicRequests() {
  const { session } = useAuth();
  const isAdmin = Boolean(session?.isAdmin);
  const notify = useNotify();
  const draft = useDraftRows();
  const admin = useAdminRequests(isAdmin);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [lastCreated, setLastCreated] = useState<MusicRequestRecord | null>(null);

  const submit = useCallback(async () => {
    const items = buildRequestItems(draft.rows);
    if (items.length === 0) {
      setSubmitError('Indica al menos un artista.');
      return;
    }
    setSubmitting(true);
    setSubmitError(null);
    try {
      const record = await createMusicRequest(items);
      setLastCreated(record);
      draft.resetRows();
      notify('Pedido enviado para autorización');
      if (isAdmin) admin.refresh();
    } catch (err) {
      setSubmitError(errorMessage(err, 'No se pudo enviar el pedido.'));
    } finally {
      setSubmitting(false);
    }
  }, [admin, draft, isAdmin, notify]);

  return {
    isAdmin,
    ...draft,
    submitting,
    submitError,
    lastCreated,
    clearCreated: () => setLastCreated(null),
    submit,
    admin,
  };
}
