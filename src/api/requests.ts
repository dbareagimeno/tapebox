import type { DownloadResult, MusicRequestRecord, RequestItemInput } from '../domain/requests';

interface ErrorPayload {
  error?: string;
  detail?: string;
}

interface RequestsListResponse {
  requests?: MusicRequestRecord[];
}

function defaultErrorMessage(status: number): string {
  if (status === 401) return 'Sesión no válida o caducada.';
  if (status === 403) return 'Solo el administrador puede realizar esta acción.';
  if (status === 404) return 'El servicio de pedidos no está disponible en este servidor.';
  if (status === 503) return 'El servicio de pedidos no está disponible ahora mismo.';
  return `No se pudo completar el pedido (HTTP ${status}).`;
}

async function parseJson<T>(res: Response): Promise<T> {
  const isJson = res.headers.get('content-type')?.includes('application/json');
  const data = isJson ? ((await res.json().catch(() => null)) as (T & ErrorPayload) | null) : null;
  if (!res.ok) {
    throw new Error(data?.error ?? data?.detail ?? defaultErrorMessage(res.status));
  }
  if (!data) {
    throw new Error('El servidor no devolvió una respuesta JSON válida.');
  }
  return data;
}

/** Creates a pending music download request for any authenticated user. */
export async function createMusicRequest(
  items: RequestItemInput[],
  signal?: AbortSignal,
): Promise<MusicRequestRecord> {
  const res = await fetch('/api/v1/requests', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ items }),
    ...(signal && { signal }),
  });
  return parseJson<MusicRequestRecord>(res);
}

/** Lists pending and authorized requests (admin only). */
export async function listMusicRequests(signal?: AbortSignal): Promise<MusicRequestRecord[]> {
  const res = await fetch('/api/v1/requests', {
    credentials: 'same-origin',
    headers: { Accept: 'application/json' },
    cache: 'no-store',
    ...(signal && { signal }),
  });
  const data = await parseJson<RequestsListResponse>(res);
  return Array.isArray(data.requests) ? data.requests : [];
}

/** Authorizes and downloads a pending request by id (admin only). */
export async function authorizeMusicRequest(
  requestId: string,
  signal?: AbortSignal,
): Promise<DownloadResult> {
  const res = await fetch('/api/v1/download', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ items: [], confirm: true, request_id: requestId }),
    ...(signal && { signal }),
  });
  return parseJson<DownloadResult>(res);
}
