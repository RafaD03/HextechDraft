import { Download, Loader2, RefreshCw, Sparkles, X } from 'lucide-react'
import type { UpdaterState } from '../types/lol'

interface UpdateBannerProps {
  updaterState: UpdaterState
  dismissed: boolean
  onInstall: () => void
  onDismiss: () => void
}

export function UpdateBanner({
  updaterState,
  dismissed,
  onInstall,
  onDismiss,
}: UpdateBannerProps) {
  if (dismissed) return null
  if (
    updaterState.status !== 'available' &&
    updaterState.status !== 'downloading' &&
    updaterState.status !== 'downloaded'
  ) {
    return null
  }

  const isDownloaded = updaterState.status === 'downloaded'
  const versionTag = updaterState.latestVersion
    ? `v${updaterState.latestVersion}`
    : ''

  return (
    <div
      className={`rounded-xl border px-3.5 py-2.5 text-xs shadow-lg transition-all ${
        isDownloaded
          ? 'border-emerald-400/50 bg-gradient-to-r from-emerald-500/15 via-[#102424] to-[#0f1a2c] text-emerald-100'
          : 'border-[#0ac8b9]/45 bg-gradient-to-r from-[#0ac8b9]/14 via-[#112035] to-[#0f182a] text-slate-100'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5">
          {isDownloaded ? (
            <Sparkles className="h-4 w-4 shrink-0 text-emerald-400" />
          ) : updaterState.status === 'downloading' ? (
            <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[#0ac8b9]" />
          ) : (
            <Download className="h-4 w-4 shrink-0 text-[#0ac8b9]" />
          )}

          <div>
            <span className="font-bold text-[#f0e6d2]">
              {isDownloaded
                ? `Nueva versión ${versionTag} lista para instalar`
                : `Nueva versión ${versionTag} disponible — Descargando...`}
            </span>
            {updaterState.status === 'downloading' && (
              <span className="ml-2 tabular-nums font-semibold text-[#0ac8b9]">
                {updaterState.percent}%
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          {isDownloaded && (
            <button
              onClick={onInstall}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-400 px-3 py-1.5 text-xs font-bold text-slate-950 shadow-sm transition hover:brightness-110"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Reiniciar y actualizar
            </button>
          )}
          <button
            onClick={onDismiss}
            className="rounded-md p-1 text-slate-400 transition hover:bg-slate-800 hover:text-white"
            aria-label="Ocultar aviso de actualización"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {updaterState.status === 'downloading' && (
        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#0ac8b9] to-emerald-400 transition-all duration-300"
            style={{ width: `${Math.max(4, updaterState.percent)}%` }}
          />
        </div>
      )}
    </div>
  )
}
