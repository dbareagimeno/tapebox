import { describe, expect, it } from 'vitest';
import {
  buildRequestItems,
  countPendingRequests,
  createEmptyRow,
  describeRequestItem,
  describeRequestScope,
  isPendingRequest,
  type MusicRequestRecord,
} from './requests';

function makeRecord(status: string, id = 'req-1'): MusicRequestRecord {
  return {
    request_id: id,
    items: [{ artista: 'Radiohead', album: 'Pablo Honey', cancion: null }],
    out: '~/Música',
    status,
    plan: {
      items: [],
      total_tracks: 12,
      already_present: 0,
      to_download: 12,
      out: '~/Música',
    },
  };
}

describe('domain/requests', () => {
  it('creates an empty draft row', () => {
    expect(createEmptyRow(3)).toEqual({ id: 3, artista: '', album: '', cancion: '' });
  });

  it('normalizes, filters empty artists, and deduplicates rows', () => {
    const items = buildRequestItems([
      { id: 1, artista: '  Radiohead ', album: '  ', cancion: '' },
      { id: 2, artista: '   ', album: 'Ignored', cancion: '' },
      { id: 3, artista: 'radiohead', album: '', cancion: '   ' },
      { id: 4, artista: 'Rihanna', album: ' Anti ', cancion: ' Work ' },
      { id: 5, artista: 'Rihanna', album: 'anti', cancion: 'work' },
    ]);
    expect(items).toEqual([
      { artista: 'Radiohead', album: null, cancion: null },
      { artista: 'Rihanna', album: 'Anti', cancion: 'Work' },
    ]);
  });

  it('describes request scope and item summary', () => {
    expect(describeRequestScope({ artista: 'Radiohead', album: null, cancion: null })).toBe(
      'Discografía',
    );
    expect(describeRequestScope({ artista: 'Rihanna', album: 'Anti', cancion: null })).toBe(
      'Álbum',
    );
    expect(describeRequestScope({ artista: 'Rihanna', album: null, cancion: 'Diamonds' })).toBe(
      'Single',
    );
    expect(describeRequestScope({ artista: 'Rihanna', album: 'Anti', cancion: 'Work' })).toBe(
      'Canción',
    );

    expect(describeRequestItem({ artista: 'Radiohead', album: null, cancion: null })).toBe(
      'Radiohead (discografía)',
    );
    expect(describeRequestItem({ artista: 'Rihanna', album: 'Anti', cancion: null })).toBe(
      'Rihanna — Anti',
    );
    expect(describeRequestItem({ artista: 'Rihanna', album: 'Anti', cancion: 'Work' })).toBe(
      'Rihanna — Anti — Work',
    );
  });

  it('identifies and counts pending requests', () => {
    const records = [
      makeRecord('pending_authorization', '1'),
      makeRecord('authorized', '2'),
      makeRecord('pending_authorization', '3'),
    ];
    expect(isPendingRequest(records[0]!)).toBe(true);
    expect(isPendingRequest(records[1]!)).toBe(false);
    expect(countPendingRequests(records)).toBe(2);
  });
});
