import {
  AlertCircle,
  Check,
  Download,
  Loader2,
  Package,
  ShieldAlert,
  Sparkles,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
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
  const [failedSrc, setFailedSrc] = useState<string | null>(null)
  const imgFailed = failedSrc === item.iconUrl

  return (
    <div
      className="group flex items-center gap-2 rounded-lg border border-slate-800/90 bg-[#0d1424]/90 p-1.5 transition hover:border-[#c8aa6e]/50"
      title={item.reason ? `${item.name} (${item.gold}g) — ${item.reason}` : `${item.name} (${item.gold}g)`}
    >
      <div className="relative h-8 w-8 shrink-0 overflow-hidden rounded-md border border-[#c8aa6e]/40 bg-slate-950">
        {!imgFailed ? (
          <img
            key={item.iconUrl}
            src={item.iconUrl}
            alt={item.name}
            loading="lazy"
            onError={() => setFailedSrc(item.iconUrl)}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center font-display text-[10px] font-bold text-slate-400">
            {item.name.slice(0, 2).toUpperCase()}
          </div>
        )}
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-1">
          <span className="truncate text-[11px] font-semibold leading-tight text-slate-100">
            {item.name}
          </span>
          {item.gold > 0 && (
            <span className="tabular-nums shrink-0 text-[9px] font-semibold text-[#c8aa6e]">
              {item.gold}g
            </span>
          )}
        </div>
        {item.tag && (
          <div className="mt-0.5 flex items-center gap-1">
            <span
              className={`rounded px-1 py-0.2 text-[8px] font-bold uppercase ${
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
          <p className="mt-0.5 line-clamp-1 text-[9px] leading-tight text-slate-400">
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

  const isMountedRef = useRef(true)
  const activeChampIdRef = useRef(champion.id)
  const timersRef = useRef<Set<ReturnType<typeof setTimeout>>>(new Set())

  useEffect(() => {
    activeChampIdRef.current = champion.id
  }, [champion.id])

  useEffect(() => {
    isMountedRef.current = true
    const timers = timersRef.current
    return () => {
      isMountedRef.current = false
      for (const id of timers) clearTimeout(id)
      timers.clear()
    }
  }, [])

  const scheduleTimeout = (fn: () => void, ms: number) => {
    const id = setTimeout(() => {
      timersRef.current.delete(id)
      if (!isMountedRef.current) return
      fn()
    }, ms)
    timersRef.current.add(id)
  }

  const isSuccess = importStatus?.champId === champion.id && importStatus.ok
  const isError = importStatus?.champId === champion.id && !importStatus.ok

  const handleImportBuild = async () => {
    if (importing) return
    const targetChampId = champion.id
    const targetChampName = champion.name
    setImporting(true)
    setImportStatus(null)

    const payload = buildLcuItemSetPayload(champion, build)
    const electronApi = window.hextechElectron

    if (electronApi?.importItemSet) {
      try {
        const res = await electronApi.importItemSet(payload)
        if (!isMountedRef.current) return
        setImporting(false)
        if (activeChampIdRef.current !== targetChampId) return
        if (res.ok) {
          setImportStatus({ champId: targetChampId, ok: true })
          onNotify(res.message, 'success')
          scheduleTimeout(() => {
            setImportStatus((c) => (c?.champId === targetChampId ? null : c))
          }, 4000)
          return
        }

        // Copy JSON to clipboard as fallback when LoL isn't running
        try {
          await navigator.clipboard.writeText(JSON.stringify(payload, null, 2))
        } catch {
          // Ignore
        }
        if (!isMountedRef.current || activeChampIdRef.current !== targetChampId) return
        setImportStatus({ champId: targetChampId, ok: false })
        onNotify(res.message, 'info')
        scheduleTimeout(() => {
          setImportStatus((c) => (c?.champId === targetChampId ? null : c))
        }, 4000)
        return
      } catch (err) {
        if (!isMountedRef.current) return
        setImporting(false)
        if (activeChampIdRef.current !== targetChampId) return
        setImportStatus({ champId: targetChampId, ok: false })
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
    if (!isMountedRef.current) return
    scheduleTimeout(() => {
      setImporting(false)
      if (activeChampIdRef.current !== targetChampId) return
      setImportStatus({ champId: targetChampId, ok: true })
      onNotify(
        `Set de objetos de ${targetChampName} copiado como JSON oficial de Riot. En la app de escritorio se importa directo al cliente de LoL.`,
        'info'
      )
      scheduleTimeout(() => {
        setImportStatus((c) => (c?.champId === targetChampId ? null : c))
      }, 3500)
    }, 350)
  }

  return (
    <section className="rounded-2xl border border-slate-800/90 bg-[#11192a]/90 p-3 shadow-xl shadow-black/30">
      <div className="mb-2.5 flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <Package className="h-3.5 w-3.5 shrink-0 text-[#c8aa6e]" />
            <h2 className="truncate font-display text-base font-bold tracking-wide text-[#f0e6d2]">
              Build · {champion.name}
            </h2>
            {hasRealMetaBuild && (
              <span className="rounded border border-emerald-400/40 bg-emerald-500/15 px-1.5 py-0.2 text-[9px] font-bold tracking-wide text-emerald-300 uppercase">
                Meta Real · OP.GG
              </span>
            )}
          </div>
          <p className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-400">
            <Sparkles className="h-3 w-3 shrink-0 text-[#0ac8b9]" />
            <span className="line-clamp-1" title={build.adaptationSummary}>
              {build.adaptationSummary}
            </span>
          </p>
        </div>

        <button
          onClick={handleImportBuild}
          disabled={importing}
          className={`inline-flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition ${
            isSuccess
              ? 'border border-emerald-400/50 bg-emerald-500/20 text-emerald-300'
              : isError
                ? 'border border-amber-400/50 bg-amber-500/15 text-amber-200'
                : 'border border-[#c8aa6e]/50 bg-[#c8aa6e]/15 text-[#f0e6d2] hover:bg-[#c8aa6e]/25'
          }`}
        >
          {importing ? (
            <>
              <Loader2 className="h-3 w-3 animate-spin" />
              Importando...
            </>
          ) : isSuccess ? (
            <>
              <Check className="h-3 w-3" />
              {lcuConnected ? '¡Importada!' : '¡JSON listo!'}
            </>
          ) : isError ? (
            <>
              <AlertCircle className="h-3 w-3" />
              JSON copiado
            </>
          ) : (
            <>
              <Download className="h-3 w-3 text-[#c8aa6e]" />
              {isDesktop ? 'Importar Build al cliente' : 'Importar Build (JSON)'}
            </>
          )}
        </button>
      </div>

      {/* Boots + Core + Situational */}
      <div className="space-y-2.5">
        <div>
          <div className="mb-1 text-[9px] font-bold tracking-wider text-slate-400 uppercase">
            Botas y Core (3 principales)
          </div>
          <div className={`grid gap-1.5 ${compactMode ? 'grid-cols-1' : 'grid-cols-2'}`}>
            <ItemTile item={build.boots} highlightTag />
            {build.core.map((item) => (
              <ItemTile key={item.id} item={item} />
            ))}
          </div>
        </div>

        {/* Dynamic Situational Items */}
        <div>
          <div className="mb-1 flex items-center gap-1 text-[9px] font-bold tracking-wider text-[#0ac8b9] uppercase">
            <ShieldAlert className="h-3 w-3" />
            <span>Situacionales vs este equipo</span>
          </div>
          <div className={`grid gap-1.5 ${compactMode ? 'grid-cols-1' : 'grid-cols-2'}`}>
            {build.situational.map((item, idx) => (
              <div
                key={item.id}
                className={!compactMode && idx === 2 ? 'col-span-2' : ''}
              >
                <ItemTile item={item} highlightTag />
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
