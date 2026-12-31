import { formatTime, songsLabel } from '../domain/format';
import {
  describeRequestItem,
  describeRequestScope,
  type DownloadManifestResult,
  type DownloadResult,
  type DownloadTrackResult,
  type RequestPlan,
  type RequestPlanManifest,
} from '../domain/requests';

function ManifestBlock({ manifest }: { manifest: RequestPlanManifest }) {
  return (
    <div className="rounded-xl bg-black/30 p-3">
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
        <h4 className="text-sm font-semibold">{manifest.album}</h4>
        <span className="text-xs text-muted">{manifest.source}</span>
      </div>
      <ul className="divide-y divide-white/5 text-sm">
        {manifest.tracks.map((track) => (
          <li
            key={`${track.number}-${track.title}`}
            className="flex flex-wrap items-center gap-2 py-2"
          >
            <span className="w-6 shrink-0 text-right text-xs text-muted tabular-nums">
              {track.number}
            </span>
            <span className="min-w-0 flex-1 truncate">{track.title}</span>
            {track.duration_seconds !== null && (
              <span className="text-xs text-muted tabular-nums">
                {formatTime(track.duration_seconds)}
              </span>
            )}
            <span
              className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                track.present ? 'bg-accent/15 text-accent' : 'bg-amber-500/15 text-amber-300'
              }`}
            >
              {track.present ? 'Ya presente' : 'A descargar'}
            </span>
            <span
              className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                track.native_flac_possible
                  ? 'bg-emerald-500/15 text-emerald-300'
                  : 'bg-white/10 text-muted'
              }`}
            >
              {track.native_flac_possible ? 'FLAC nativo posible' : 'Lossy probable'}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function RequestPlanCard({ plan }: { plan: RequestPlan }) {
  return (
    <div className="space-y-4">
      <p className="text-xs text-muted">
        {songsLabel(plan.total_tracks)} · {plan.already_present} ya presentes ·{' '}
        <span className="font-semibold text-white">{plan.to_download} a descargar</span>
      </p>
      {plan.items.map((item, idx) => (
        <div
          key={`${item.artista}-${item.album ?? ''}-${item.cancion ?? ''}-${idx}`}
          className="space-y-2"
        >
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-semibold">{describeRequestItem(item)}</h3>
            <span className="rounded-full bg-white/10 px-2 py-0.5 text-[11px] text-muted">
              {describeRequestScope(item)}
            </span>
          </div>
          {item.error && <p className="text-sm text-red-400">{item.error}</p>}
          {item.manifests?.map((manifest, mIdx) => (
            <ManifestBlock key={`${manifest.album}-${mIdx}`} manifest={manifest} />
          ))}
        </div>
      ))}
      <p className="text-[11px] text-muted">
        La confirmación de FLAC nativo solo es definitiva tras descargar y verificar con ffprobe.
      </p>
    </div>
  );
}

function nativeFlacBadge(track: DownloadTrackResult) {
  if (track.native_flac === true) {
    return (
      <span className="rounded-full bg-accent/15 px-2 py-0.5 text-[11px] text-accent">
        FLAC nativo
      </span>
    );
  }
  if (track.native_flac === false) {
    return (
      <span className="rounded-full bg-red-500/15 px-2 py-0.5 text-[11px] text-red-300">
        No nativo
      </span>
    );
  }
  return (
    <span className="rounded-full bg-white/10 px-2 py-0.5 text-[11px] text-muted">
      Sin confirmar
    </span>
  );
}

function DownloadManifestBlock({ manifest }: { manifest: DownloadManifestResult }) {
  return (
    <div className="rounded-xl bg-black/30 p-3">
      <h4 className="mb-2 text-sm font-semibold">
        {manifest.artista} — {manifest.album}
      </h4>
      <ul className="divide-y divide-white/5 text-sm">
        {manifest.results.map((track, idx) => (
          <li key={`${track.title}-${idx}`} className="flex flex-wrap items-center gap-2 py-2">
            <span className="min-w-0 flex-1 truncate">{track.title}</span>
            <span className="rounded-full bg-white/10 px-2 py-0.5 text-[11px] text-white">
              {track.status}
            </span>
            {track.source && <span className="text-xs text-muted">{track.source}</span>}
            {nativeFlacBadge(track)}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function DownloadResultCard({ result }: { result: DownloadResult }) {
  return (
    <div className="mt-3 space-y-2 border-t border-white/10 pt-3">
      <p className="text-xs font-semibold tracking-wider text-accent uppercase">
        Resultado de la descarga
      </p>
      {result.items.flatMap((item, idx) =>
        item.manifests.map((manifest, mIdx) => (
          <DownloadManifestBlock key={`${idx}-${mIdx}-${manifest.album}`} manifest={manifest} />
        )),
      )}
    </div>
  );
}
