// @vitest-environment jsdom
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as requestsApi from '../api/requests';
import type { MusicRequestRecord } from '../domain/requests';
import * as authContext from './AuthContext';
import { NoticeProvider } from './NoticeContext';
import { useMusicRequests } from './useMusicRequests';

const SAMPLE_RECORD: MusicRequestRecord = {
  request_id: 'req-42',
  items: [{ artista: 'Radiohead', album: 'Pablo Honey', cancion: null }],
  out: '~/Música',
  status: 'pending_authorization',
  plan: {
    items: [],
    total_tracks: 12,
    already_present: 2,
    to_download: 10,
    out: '~/Música',
  },
};

function wrapper({ children }: { children: ReactNode }) {
  return <NoticeProvider>{children}</NoticeProvider>;
}

function mockSession(isAdmin: boolean) {
  vi.spyOn(authContext, 'useAuth').mockReturnValue({
    session: {
      username: 'user',
      name: 'User',
      subsonicSalt: 's',
      subsonicToken: 't',
      isAdmin,
      mode: 'sso',
    },
    loading: false,
    unreachable: false,
    login: vi.fn(),
    logout: vi.fn(),
  });
}

describe('useMusicRequests', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('validates empty rows and creates a request for a non-admin user', async () => {
    mockSession(false);
    const listSpy = vi.spyOn(requestsApi, 'listMusicRequests');
    const createSpy = vi.spyOn(requestsApi, 'createMusicRequest').mockResolvedValue(SAMPLE_RECORD);

    const { result } = renderHook(() => useMusicRequests(), { wrapper });
    expect(result.current.isAdmin).toBe(false);
    expect(listSpy).not.toHaveBeenCalled();

    await act(async () => {
      await result.current.submit();
    });
    expect(result.current.submitError).toMatch(/al menos un artista/i);

    act(() => {
      result.current.updateRow(result.current.rows[0]!.id, 'artista', 'Radiohead');
      result.current.updateRow(result.current.rows[0]!.id, 'album', 'Pablo Honey');
      result.current.addRow();
    });
    expect(result.current.rows).toHaveLength(2);

    act(() => {
      result.current.removeRow(result.current.rows[1]!.id);
    });
    expect(result.current.rows).toHaveLength(1);

    await act(async () => {
      await result.current.submit();
    });

    expect(createSpy).toHaveBeenCalledWith([
      { artista: 'Radiohead', album: 'Pablo Honey', cancion: null },
    ]);
    expect(result.current.lastCreated).toEqual(SAMPLE_RECORD);
    expect(result.current.rows[0]!.artista).toBe('');

    act(() => {
      result.current.clearCreated();
    });
    expect(result.current.lastCreated).toBeNull();
  });

  it('loads pending requests and authorizes downloads for admins', async () => {
    mockSession(true);
    vi.spyOn(requestsApi, 'listMusicRequests').mockResolvedValue([SAMPLE_RECORD]);
    const authSpy = vi
      .spyOn(requestsApi, 'authorizeMusicRequest')
      .mockResolvedValue({ request_id: 'req-42', items: [], deploy: null });

    const { result } = renderHook(() => useMusicRequests(), { wrapper });

    await waitFor(() => expect(result.current.admin.requests).toHaveLength(1));

    await act(async () => {
      await result.current.admin.authorize('req-42');
    });

    expect(authSpy).toHaveBeenCalledWith('req-42');
    expect(result.current.admin.requests[0]!.status).toBe('authorized');
    expect(result.current.admin.downloads['req-42']).toBeDefined();
  });

  it('surfaces errors from create, list, and authorize', async () => {
    mockSession(true);
    vi.spyOn(requestsApi, 'listMusicRequests').mockRejectedValue(new Error('Sin conexión'));
    vi.spyOn(requestsApi, 'createMusicRequest').mockRejectedValue(new Error('MusicBrainz 503'));
    vi.spyOn(requestsApi, 'authorizeMusicRequest').mockRejectedValue(new Error('Fallo descarga'));

    const { result } = renderHook(() => useMusicRequests(), { wrapper });
    await waitFor(() => expect(result.current.admin.error).toBe('Sin conexión'));

    act(() => {
      result.current.updateRow(result.current.rows[0]!.id, 'artista', 'Radiohead');
    });
    await act(async () => {
      await result.current.submit();
    });
    expect(result.current.submitError).toBe('MusicBrainz 503');

    await act(async () => {
      await result.current.admin.authorize('req-42');
    });
    expect(result.current.admin.error).toBe('Fallo descarga');
  });
});
