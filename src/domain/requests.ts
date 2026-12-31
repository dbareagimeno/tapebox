export interface RequestItemInput {
  artista: string;
  album: string | null;
  cancion: string | null;
}

export interface RequestDraftRow {
  id: number;
  artista: string;
  album: string;
  cancion: string;
}

interface RequestPlanTrack {
  number: number;
  title: string;
  duration_seconds: number | null;
  present: boolean;
  will_download: boolean;
  native_flac_possible: boolean;
  native_flac_confirmed?: boolean;
  native_flac?: boolean | null;
  source_hint?: string;
  provenance_hint?: string;
}

export interface RequestPlanManifest {
  artista: string;
  album: string;
  source: string;
  archive_item?: string | null;
  mbid?: string | null;
  tracks: RequestPlanTrack[];
}

interface RequestPlanItem extends RequestItemInput {
  kind: string;
  error?: string;
  manifests?: RequestPlanManifest[];
}

export interface RequestPlan {
  items: RequestPlanItem[];
  total_tracks: number;
  already_present: number;
  to_download: number;
  out: string;
}

export interface MusicRequestRecord {
  request_id: string;
  items: RequestItemInput[];
  out: string;
  status: string;
  plan: RequestPlan;
}

export interface DownloadTrackResult {
  title: string;
  status: string;
  source?: string;
  reason?: string;
  native_flac?: boolean | null;
  native_flac_confirmed?: boolean;
  provenance?: string;
}

export interface DownloadManifestResult {
  artista: string;
  album: string;
  source: string;
  results: DownloadTrackResult[];
  summary?: string;
}

interface DownloadItemResult extends RequestItemInput {
  kind: string;
  manifests: DownloadManifestResult[];
}

export interface DownloadResult {
  request_id?: string;
  items: DownloadItemResult[];
  deploy?: {
    ok: boolean;
    verified?: { artista: string; album: string; ok: boolean }[];
  } | null;
}

export function createEmptyRow(id: number): RequestDraftRow {
  return { id, artista: '', album: '', cancion: '' };
}

function cleanField(value: string): string | null {
  const trimmed = value.trim();
  return trimmed || null;
}

function itemKey(item: RequestItemInput): string {
  return [item.artista, item.album ?? '', item.cancion ?? '']
    .map((part) => part.toLocaleLowerCase())
    .join('\u0000');
}

/** Keeps rows with an artist, normalizes empty fields to null, and drops duplicates. */
export function buildRequestItems(rows: RequestDraftRow[]): RequestItemInput[] {
  const result: RequestItemInput[] = [];
  const seen = new Set<string>();
  for (const row of rows) {
    const artista = cleanField(row.artista);
    if (!artista) continue;
    const item: RequestItemInput = {
      artista,
      album: cleanField(row.album),
      cancion: cleanField(row.cancion),
    };
    const key = itemKey(item);
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(item);
  }
  return result;
}

export function describeRequestScope(item: RequestItemInput): string {
  if (item.album && item.cancion) return 'Canción';
  if (item.album) return 'Álbum';
  if (item.cancion) return 'Single';
  return 'Discografía';
}

export function describeRequestItem(item: RequestItemInput): string {
  const parts = [item.artista];
  if (item.album) parts.push(item.album);
  if (item.cancion) parts.push(item.cancion);
  if (parts.length === 1) return `${item.artista} (discografía)`;
  return parts.join(' — ');
}

export function isPendingRequest(record: MusicRequestRecord): boolean {
  return record.status === 'pending_authorization';
}

export function countPendingRequests(records: MusicRequestRecord[]): number {
  return records.filter(isPendingRequest).length;
}
