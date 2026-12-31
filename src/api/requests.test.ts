import { afterEach, describe, expect, it, vi } from 'vitest';
import { authorizeMusicRequest, createMusicRequest, listMusicRequests } from './requests';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('api/requests', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('posts a new request to /api/v1/requests', async () => {
    const record = {
      request_id: 'abc123',
      items: [{ artista: 'Radiohead', album: null, cancion: null }],
      out: '~/Música',
      status: 'pending_authorization',
      plan: { items: [], total_tracks: 1, already_present: 0, to_download: 1, out: '~/Música' },
    };
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse(record));

    const result = await createMusicRequest(record.items);
    expect(result).toEqual(record);
    expect(fetchSpy).toHaveBeenCalledWith(
      '/api/v1/requests',
      expect.objectContaining({
        method: 'POST',
        credentials: 'same-origin',
        body: JSON.stringify({ items: record.items }),
      }),
    );
  });

  it('lists requests from GET /api/v1/requests', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(jsonResponse({ requests: [{ request_id: 'r1' }] }));

    const result = await listMusicRequests();
    expect(result).toHaveLength(1);
    expect(fetchSpy).toHaveBeenCalledWith(
      '/api/v1/requests',
      expect.objectContaining({ credentials: 'same-origin', cache: 'no-store' }),
    );
  });

  it('returns empty list when server omits requests array', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse({}));
    expect(await listMusicRequests()).toEqual([]);
  });

  it('authorizes a request via POST /api/v1/download with confirm: true', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(jsonResponse({ request_id: 'abc123', items: [], deploy: null }));

    const result = await authorizeMusicRequest('abc123');
    expect(result.request_id).toBe('abc123');
    expect(fetchSpy).toHaveBeenCalledWith(
      '/api/v1/download',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ items: [], confirm: true, request_id: 'abc123' }),
      }),
    );
  });

  it('surfaces backend error and detail messages', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      jsonResponse({ error: 'MusicBrainz 503' }, 502),
    );
    await expect(
      createMusicRequest([{ artista: 'Radiohead', album: null, cancion: null }]),
    ).rejects.toThrow('MusicBrainz 503');

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      jsonResponse({ detail: 'Solo el administrador' }, 403),
    );
    await expect(listMusicRequests()).rejects.toThrow('Solo el administrador');
  });

  it('handles non-JSON errors and fallback HTTP statuses', async () => {
    const html = (status: number) =>
      new Response('<html>error</html>', { status, headers: { 'Content-Type': 'text/html' } });

    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(html(401))
      .mockResolvedValueOnce(html(403))
      .mockResolvedValueOnce(html(404))
      .mockResolvedValueOnce(html(503))
      .mockResolvedValueOnce(html(500))
      .mockResolvedValueOnce(html(200));

    await expect(listMusicRequests()).rejects.toThrow(/Sesión no válida/);
    await expect(listMusicRequests()).rejects.toThrow(/Solo el administrador/);
    await expect(listMusicRequests()).rejects.toThrow(/no está disponible en este servidor/);
    await expect(listMusicRequests()).rejects.toThrow(/no está disponible ahora mismo/);
    await expect(listMusicRequests()).rejects.toThrow(/HTTP 500/);
    await expect(listMusicRequests()).rejects.toThrow(/JSON válida/);
  });
});
