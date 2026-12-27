import {
  AlertCircle,
  Check,
  Download,
  Loader2,
  Package,
  ShieldAlert,
  Sparkles,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import type {
  BuildItemEntry,
  Champion,
  ChampionLiveMeta,
  DDragonAssets,
  EnemyDraft,
} from '../types/lol'
import { buildLcuItemSetPayload, buildSituationalItems } from '../utils/itemBuilds'

interface BuildsPanelProps {
  champion: Champion
  enemyDraft: EnemyDraft
  assets: DDragonAssets
  liveMeta?: ChampionLiveMeta | null
  lcuConnected: boolean
  isDesktop: boolean
  compactMode?: boolean
  onNotify: (message: string, variant?: 'success' | 'error' | 'info') => void
}

function ItemTile({
  item,
  highlightTag,
}: {
  item: BuildItemEntry
  highlightTag?: boolean
}) {
  const [imgFailed, setImgFailed] = useState(false)

  return (
    <div
      className="group flex items-center gap-2.5 rounded-xl border border-slate-800/90 bg-[#0d1424]/90 p-2 transition hover:border-[#c8aa6e]/50"
      title={item.reason ? `${item.name} (${item.gold}g) — ${item.reason}` : `${item.name} (${item.gold}g)`}
    >
      <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-lg border border-[#c8aa6e]/40 bg-slate-950">
        {!imgFailed ? (
          <img
            key={item.iconUrl}
            src={item.iconUrl}
            alt={item.name}
            loading="lazy"
            onError={() => setImgFailed(true)}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center font-display text-xs font-bold text-slate-400">
            {item.name.slice(0, 2).toUpperCase()}
          </div>
        )}
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-1.5">
          <span className="truncate text-xs font-semibold text-slate-100">
            {item.name}
          </span>
          {item.gold > 0 && (
            <span className="tabular-nums shrink-0 text-[10px] font-semibold text-[#c8aa6e]">
              {item.gold}g
            </span>
          )}
        </div>
        {item.tag && (
          <div className="mt-0.5 flex items-center gap-1">
            <span
              className={`rounded px-1.5 py-0.2 text-[9px] font-bold uppercase ${
                highlightTag && item.tag.includes('Anti-Curación')
                  ? 'bg-rose-500/20 text-rose-300'
                  : highlightTag && item.tag.includes('Anti-AD')
                    ? 'bg-orange-500/20 text-orange-300'
                    : highlightTag && item.tag.includes('Anti-AP')
                      ? 'bg-indigo-500/20 text-indigo-300'
                      : highlightTag && item.tag.includes('Anti-Tanque')
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-[#0ac8b9]/15 text-[#7cece2]'
              }`}
            >
              {item.tag}
            </span>
          </div>
        )}
        {item.reason && (
          <p className="mt-0.5 line-clamp-2 text-[10px] leading-snug text-slate-400">
            {item.reason}
          </p>
        )}
      </div>
    </div>
  )
}

export function BuildsPanel({
  champion,
  enemyDraft,
  assets,
  liveMeta = null,
  lcuConnected,
  isDesktop,
  compactMode = false,
  onNotify,
}: BuildsPanelProps) {
  const build = useMemo(
    () => buildSituationalItems(champion, enemyDraft, assets, liveMeta),
    [champion, enemyDraft, assets, liveMeta]
  )
  const hasRealMetaBuild = Boolean(liveMeta && liveMeta.coreItems.length > 0)

  const [importing, setImporting] = useState(false)
  const [importStatus, setImportStatus] = useState<{
    champId: string
    ok: boolean
  } | null>(null)

  const isSuccess = importStatus?.champId === champion.id && importStatus.ok
  const isError = importStatus?.champId === champion.id && !importStatus.ok

  const handleImportBuild = async () => {
    if (importing) return
    setImporting(true)
    setImportStatus(null)

    const payload = buildLcuItemSetPayload(champion, build)
    const electronApi = window.hextechElectron

    if (electronApi?.importItemSet) {
      try {
        const res = await electronApi.importItemSet(payload)
        setImporting(false)
        if (res.ok) {
          setImportStatus({ champId: champion.id, ok: true })
          onNotify(res.message, 'success')
          setTimeout(() => {
            setImportStatus((c) => (c?.champId === champion.id ? null : c))
          }, 4000)
          return
        }

        // Copy JSON to clipboard as fallback when LoL isn't running
        try {
          await navigator.clipboard.writeText(JSON.stringify(payload, null, 2))
        } catch {
          // Ignore
        }
        setImportStatus({ champId: champion.id, ok: false })
        onNotify(res.message, 'info')
        setTimeout(() => {
          setImportStatus((c) => (c?.champId === champion.id ? null : c))
        }, 4000)
        return
      } catch (err) {
        setImporting(false)
        setImportStatus({ champId: champion.id, ok: false })
        onNotify(
          `Error importando Set de Objetos: ${err instanceof Error ? err.message : String(err)}`,
          'error'
        )
        return
      }
    }

    // Web mode: copy valid Riot Item Set JSON to clipboard
    try {
      await navigator.clipboard.writeText(JSON.stringify(payload, null, 2))
    } catch {
      // Ignore
    }
    setTimeout(() => {
      setImporting(false)
      setImportStatus({ champId: champion.id, ok: true })
      onNotify(
        `Set de objetos de ${champion.name} copiado como JSON oficial de Riot. En la app de escritorio se importa directo al cliente de LoL.`,
        'info'
      )
      setTimeout(() => {
        setImportStatus((c) => (c?.champId === champion.id ? null : c))
      }, 3500)
    }, 350)
  }

  return (
    <section
      className={`rounded-2xl border border-slate-800/90 bg-[#11192a]/90 shadow-xl shadow-black/30 ${
        compactMode ? 'p-3.5' : 'p-5'
      }`}
    >
      <div className="mb-3.5 flex flex-wrap items-start justify-between gap-2.5">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Package className="h-4 w-4 text-[#c8aa6e]" />
            <h2 className="font-display text-lg font-bold tracking-wide text-[#f0e6d2]">
              Build Situacional · {champion.name}
            </h2>
            {hasRealMetaBuild && (
              <span className="rounded-md border border-emerald-400/40 bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-emerald-300 uppercase">
                Meta Real · OP.GG
              </span>
            )}
          </div>
          <p className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-400">
            <Sparkles className="h-3 w-3 shrink-0 text-[#0ac8b9]" />
            <span>{build.adaptationSummary}</span>
          </p>
        </div>

        <button
          onClick={handleImportBuild}
          disabled={importing}
          className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition ${
            isSuccess
              ? 'border border-emerald-400/50 bg-emerald-500/20 text-emerald-300'
              : isError
                ? 'border border-amber-400/50 bg-amber-500/15 text-amber-200'
                : 'border border-[#c8aa6e]/50 bg-[#c8aa6e]/15 text-[#f0e6d2] hover:bg-[#c8aa6e]/25'
          }`}
        >
          {importing ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Importando...
            </>
          ) : isSuccess ? (
            <>
              <Check className="h-3.5 w-3.5" />
              {lcuConnected ? '¡Build importada en LoL!' : '¡Set JSON listo!'}
            </>
          ) : isError ? (
            <>
              <AlertCircle className="h-3.5 w-3.5" />
              JSON copiado (sin LoL)
            </>
          ) : (
            <>
              <Download className="h-3.5 w-3.5 text-[#c8aa6e]" />
              {isDesktop ? 'Importar Build al cliente' : 'Importar Build (JSON)'}
            </>
          )}
        </button>
      </div>

      {/* Boots + Core */}
      <div className="space-y-3">
        <div
          className={`grid gap-2.5 ${
            compactMode ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-4'
          }`}
        >
          <div className="md:col-span-1">
            <div className="mb-1.5 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
              Botas
            </div>
            <ItemTile item={build.boots} highlightTag />
          </div>

          <div className="md:col-span-3">
            <div className="mb-1.5 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
              Core Build (3 principales)
            </div>
            <div
              className={`grid gap-2 ${
                compactMode ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-3'
              }`}
            >
              {build.core.map((item) => (
                <ItemTile key={item.id} item={item} />
              ))}
            </div>
          </div>
        </div>

        {/* Dynamic Situational Items */}
        <div>
          <div className="mb-1.5 flex items-center gap-1.5 text-[10px] font-bold tracking-wider text-[#0ac8b9] uppercase">
            <ShieldAlert className="h-3 w-3" />
            <span>Objetos Situacionales contra este equipo</span>
          </div>
          <div
            className={`grid gap-2 ${
              compactMode ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-3'
            }`}
          >
            {build.situational.map((item) => (
              <ItemTile key={item.id} item={item} highlightTag />
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
