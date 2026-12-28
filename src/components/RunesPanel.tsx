import {
  AlertCircle,
  Check,
  Copy,
  Download,
  Loader2,
  RefreshCw,
  Sparkles,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  getRuneIconUrl,
  getSummonerSpellIconUrl,
  ROLE_LABELS,
  RUNE_TREES,
  STAT_SHARDS,
  TIER_STYLES,
} from '../data/constants'
import type {
  Champion,
  ChampionLiveMeta,
  DDragonAssets,
  RunePageVariant,
} from '../types/lol'
import { buildRuneVariants } from '../utils/matchupGuide'
import { ChampionAvatar } from './ChampionAvatar'

interface RunesPanelProps {
  champion: Champion
  assets: DDragonAssets
  liveMeta?: ChampionLiveMeta | null
  lcuConnected: boolean
  isDesktop: boolean
  recommendedVariantId?: RunePageVariant['id']
  laneOpponentName?: string | null
  compactMode?: boolean
  onOpenChampionChanger: () => void
  onNotify: (message: string, variant?: 'success' | 'error' | 'info') => void
}

function OfficialIcon({
  src,
  alt,
  fallbackText,
  className,
}: {
  src: string | null
  alt: string
  fallbackText: string
  className?: string
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null)
  const showFallback = !src || failedSrc === src

  if (showFallback) {
    return (
      <span
        className={`flex items-center justify-center font-display text-[10px] font-bold text-slate-200 ${className ?? ''}`}
      >
        {fallbackText}
      </span>
    )
  }

  return (
    <img
      key={src}
      src={src}
      alt={alt}
      loading="lazy"
      onError={() => setFailedSrc(src)}
      className={className}
    />
  )
}

export function RunesPanel({
  champion,
  assets,
  liveMeta = null,
  lcuConnected,
  isDesktop,
  recommendedVariantId = 'standard',
  laneOpponentName = null,
  compactMode = false,
  onOpenChampionChanger,
  onNotify,
}: RunesPanelProps) {
  const variants = useMemo(
    () => buildRuneVariants(champion, assets, liveMeta),
    [champion, assets, liveMeta]
  )
  const hasRealMetaRunes = Boolean(liveMeta && liveMeta.runePages.length > 0)

  // Track explicit user tab choice per champion so switching champions resets cleanly
  const [tabSelection, setTabSelection] = useState<{
    champId: string
    variantId: RunePageVariant['id']
  } | null>(null)

  const activeVariantId: RunePageVariant['id'] =
    tabSelection?.champId === champion.id
      ? tabSelection.variantId
      : recommendedVariantId

  const activeVariant =
    variants.find((v) => v.id === activeVariantId) ?? variants[0]
  const runes = activeVariant.page

  const [importing, setImporting] = useState(false)
  const [importState, setImportState] = useState<{
    key: string
    status: 'success' | 'error'
  } | null>(null)
  const [copiedKey, setCopiedKey] = useState<string | null>(null)

  const currentSelectionKey = `${champion.id}:${activeVariant.id}`

  const isMountedRef = useRef(true)
  const activeSelectionKeyRef = useRef(currentSelectionKey)
  const timersRef = useRef<Set<ReturnType<typeof setTimeout>>>(new Set())

  useEffect(() => {
    activeSelectionKeyRef.current = currentSelectionKey
  }, [currentSelectionKey])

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

  const primaryTree = RUNE_TREES[runes.primaryTree]
  const secondaryTree = RUNE_TREES[runes.secondaryTree]

  const primaryTreeLive = assets.runeTreesByKey[runes.primaryTree]
  const secondaryTreeLive = assets.runeTreesByKey[runes.secondaryTree]

  const primaryTreeIconUrl = getRuneIconUrl(
    primaryTreeLive?.icon ?? primaryTree.iconPath
  )
  const secondaryTreeIconUrl = getRuneIconUrl(
    secondaryTreeLive?.icon ?? secondaryTree.iconPath
  )

  const keystoneLive = assets.runesById[runes.keystoneId]
  const keystoneIconUrl = keystoneLive ? getRuneIconUrl(keystoneLive.icon) : null

  const isImported =
    importState?.key === currentSelectionKey && importState.status === 'success'
  const isImportError =
    importState?.key === currentSelectionKey && importState.status === 'error'
  const isCopied = copiedKey === currentSelectionKey

  const handleImportRunes = async () => {
    if (importing) return
    const targetSelectionKey = currentSelectionKey
    const targetChampName = champion.name
    const targetVariantLabel = activeVariant.label
    const targetKeystone = runes.keystone
    setImporting(true)
    setImportState(null)

    const electronApi = window.hextechElectron
    const pageName = `HextechDraft: ${targetChampName} (${activeVariant.shortLabel})`

    if (electronApi) {
      const payload = {
        name: pageName,
        primaryStyleId: primaryTree.id,
        subStyleId: secondaryTree.id,
        selectedPerkIds: [
          runes.keystoneId,
          ...runes.primaryRuneIds,
          ...runes.secondaryRuneIds,
          ...runes.shardIds.map((id) => STAT_SHARDS[id].perkId),
        ],
      }

      try {
        const result = await electronApi.importRunes(payload)
        if (!isMountedRef.current) return
        setImporting(false)
        if (activeSelectionKeyRef.current !== targetSelectionKey) return

        if (result.ok) {
          setImportState({ key: targetSelectionKey, status: 'success' })
          onNotify(result.message, 'success')
          scheduleTimeout(() => {
            setImportState((curr) =>
              curr?.key === targetSelectionKey ? null : curr
            )
          }, 4000)
          return
        }

        setImportState({ key: targetSelectionKey, status: 'error' })
        onNotify(result.message, 'error')
        scheduleTimeout(() => {
          setImportState((curr) =>
            curr?.key === targetSelectionKey ? null : curr
          )
        }, 4000)
        return
      } catch (err) {
        if (!isMountedRef.current) return
        setImporting(false)
        if (activeSelectionKeyRef.current !== targetSelectionKey) return
        setImportState({ key: targetSelectionKey, status: 'error' })
        onNotify(
          `No se pudo comunicar con la LCU API: ${err instanceof Error ? err.message : String(err)}`,
          'error'
        )
        return
      }
    }

    // Simulated import fallback when running in standard web browser mode
    scheduleTimeout(() => {
      setImporting(false)
      if (activeSelectionKeyRef.current !== targetSelectionKey) return
      setImportState({ key: targetSelectionKey, status: 'success' })
      onNotify(
        `Runas "${targetVariantLabel}" de ${targetChampName} (${targetKeystone}) importadas en modo simulado web. Abre la app de escritorio para enviarlas a tu cliente de LoL.`,
        'info'
      )
      scheduleTimeout(() => {
        setImportState((curr) =>
          curr?.key === targetSelectionKey ? null : curr
        )
      }, 3500)
    }, 550)
  }

  const handleCopyRunes = async () => {
    const targetSelectionKey = currentSelectionKey
    const text = [
      `[HextechDraft · Parche ${assets.version}] ${champion.name} (${ROLE_LABELS[champion.primaryRole]}) — ${activeVariant.label}`,
      `Rama Primaria (${primaryTreeLive?.name ?? primaryTree.name}): ${runes.keystone} | ${runes.primaryRunes.join(' · ')}`,
      `Rama Secundaria (${secondaryTreeLive?.name ?? secondaryTree.name}): ${runes.secondaryRunes.join(' · ')}`,
      `Fragmentos: ${runes.shardIds.map((id) => STAT_SHARDS[id].name).join(' / ')}`,
      `Hechizos: ${runes.summonerSpells.join(' + ')} | Orden habilidades: ${runes.skillOrder}`,
    ].join('\n')

    try {
      await navigator.clipboard.writeText(text)
    } catch {
      // Clipboard fallback ignored gracefully in non-secure contexts
    }
    if (!isMountedRef.current || activeSelectionKeyRef.current !== targetSelectionKey) return
    setCopiedKey(targetSelectionKey)
    onNotify(
      `Página "${activeVariant.label}" de ${champion.name} copiada al portapapeles.`,
      'success'
    )
    scheduleTimeout(() => {
      setCopiedKey((curr) => (curr === targetSelectionKey ? null : curr))
    }, 2500)
  }

  return (
    <aside
      className={`flex flex-col rounded-2xl border border-[#c8aa6e]/30 bg-[#11192a]/95 p-3.5 shadow-xl shadow-black/40 ${
        compactMode ? '' : 'xl:sticky xl:top-16'
      }`}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2.5 border-b border-slate-800 pb-2.5">
        <div className="flex items-center gap-2.5">
          <ChampionAvatar
            champion={champion}
            size="md"
            ringClassName="border-2 border-[#c8aa6e]/80 shadow-md shadow-[#c8aa6e]/15"
          />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] font-bold tracking-wider text-[#0ac8b9] uppercase">
                Tu Pick · Runas
              </span>
              {hasRealMetaRunes && (
                <span className="rounded border border-emerald-400/40 bg-emerald-500/15 px-1.5 py-0.2 text-[9px] font-bold text-emerald-300 uppercase">
                  Meta Real
                </span>
              )}
            </div>
            <div className="mt-0.5 flex items-center gap-1.5">
              <h2 className="truncate font-display text-xl leading-none font-bold text-[#f0e6d2]">
                {champion.name}
              </h2>
              <span
                className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ${TIER_STYLES[champion.tier]}`}
              >
                {champion.tier}
              </span>
            </div>
            <p className="mt-0.5 truncate text-[11px] text-slate-400">
              {champion.title} · {champion.winRate.toFixed(1)}% WR
            </p>
          </div>
        </div>

        <button
          onClick={onOpenChampionChanger}
          className="flex shrink-0 items-center gap-1 rounded-lg border border-slate-700/80 bg-[#0b111e] px-2 py-1 text-[11px] font-semibold text-slate-300 transition hover:border-[#0ac8b9]/60 hover:text-[#0ac8b9]"
          title="Elegir manualmente otro campeón para ver sus runas"
        >
          <RefreshCw className="h-3 w-3" />
          Cambiar
        </button>
      </div>

      {/* Multi-Rune Page Variant Selector Tabs */}
      <div className="mt-2.5">
        <div className="grid grid-cols-3 gap-1 rounded-xl border border-slate-800 bg-[#0b111e] p-1">
          {variants.map((variant) => {
            const isSelected = variant.id === activeVariant.id
            const isRecommended =
              Boolean(laneOpponentName) && variant.id === recommendedVariantId

            return (
              <button
                key={variant.id}
                onClick={() =>
                  setTabSelection({ champId: champion.id, variantId: variant.id })
                }
                className={`relative flex flex-col items-center justify-center rounded-lg px-1.5 py-1.5 text-center transition ${
                  isSelected
                    ? 'border border-[#0ac8b9]/60 bg-[#0ac8b9]/15 text-[#f0e6d2] shadow-sm'
                    : 'border border-transparent text-slate-400 hover:bg-slate-800/50 hover:text-slate-200'
                }`}
              >
                <span className="truncate text-[11px] font-bold">
                  {variant.shortLabel}
                </span>
                {isRecommended && (
                  <span className="mt-0.5 inline-flex items-center gap-0.5 text-[9px] font-semibold text-[#c8aa6e]">
                    <Sparkles className="h-2.5 w-2.5" />
                    Sugerida
                  </span>
                )}
              </button>
            )
          })}
        </div>

        {/* When-to-pick explanation for selected rune page */}
        <div className="mt-2 rounded-lg border border-slate-800/80 bg-[#0d1424]/90 px-2.5 py-1.5 text-[11px] leading-snug text-slate-300">
          <div className="flex items-center justify-between gap-2">
            <span className="truncate font-bold text-[#f0e6d2]">{activeVariant.label}</span>
            {laneOpponentName && activeVariant.id === recommendedVariantId && (
              <span className="shrink-0 rounded bg-[#c8aa6e]/15 px-1.5 py-0.2 text-[9px] font-semibold text-[#c8aa6e]">
                vs {laneOpponentName}
              </span>
            )}
          </div>
          <p className="mt-0.5 line-clamp-1 text-[10px] text-slate-400" title={activeVariant.whenToPick}>
            {activeVariant.whenToPick}
          </p>
        </div>
      </div>

      {/* Primary Tree */}
      <div className="mt-2 space-y-2">
        <div className={`rounded-xl border p-2.5 ${primaryTree.border} ${primaryTree.bg}`}>
          <div className="mb-1.5 flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <div className="flex h-5 w-5 items-center justify-center rounded-full border border-white/15 bg-[#0b111e] p-0.5">
                <OfficialIcon
                  src={primaryTreeIconUrl}
                  alt={primaryTreeLive?.name ?? primaryTree.name}
                  fallbackText={primaryTree.name.slice(0, 1)}
                  className="h-full w-full object-contain"
                />
              </div>
              <span className={`text-[11px] font-bold tracking-wider uppercase ${primaryTree.color}`}>
                {primaryTreeLive?.name ?? primaryTree.name}
              </span>
            </div>
            <span className="text-[9px] font-semibold tracking-wider text-slate-400 uppercase">
              Rama Primaria
            </span>
          </div>

          {/* Keystone */}
          <div className="rounded-lg border border-white/10 bg-[#0c1322]/90 p-2">
            <div className="flex items-center gap-2.5">
              <div
                className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 p-0.5 shadow-lg"
                style={{
                  borderColor: primaryTree.accent,
                  background: `radial-gradient(circle, ${primaryTree.accent}35 0%, #0b111e 80%)`,
                }}
              >
                <OfficialIcon
                  src={keystoneIconUrl}
                  alt={runes.keystone}
                  fallbackText={runes.keystone.slice(0, 2).toUpperCase()}
                  className="h-full w-full object-contain"
                />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-[9px] font-semibold tracking-wider text-slate-400 uppercase">
                  Runa Clave
                </div>
                <div className={`truncate font-display text-sm font-bold leading-tight ${primaryTree.color}`}>
                  {runes.keystone}
                </div>
                <p className="mt-0.5 line-clamp-1 text-[10px] leading-snug text-slate-400" title={runes.keystoneDesc}>
                  {runes.keystoneDesc}
                </p>
              </div>
            </div>
          </div>

          {/* 3 Minor Primary Runes in a compact 3-column grid */}
          <div className="mt-1.5 grid grid-cols-3 gap-1">
            {runes.primaryRuneIds.map((runeId, index) => {
              const liveRune = assets.runesById[runeId]
              const runeName = liveRune?.name ?? runes.primaryRunes[index]
              const iconUrl = liveRune ? getRuneIconUrl(liveRune.icon) : null

              return (
                <div
                  key={`${runeId}-${index}`}
                  title={runeName}
                  className="flex flex-col items-center gap-0.5 rounded-lg border border-slate-800/80 bg-[#0d1424]/85 px-1 py-1 text-center"
                >
                  <div
                    className="flex h-6 w-6 shrink-0 items-center justify-center overflow-hidden rounded-full border bg-[#090d16] p-0.5"
                    style={{ borderColor: `${primaryTree.accent}66` }}
                  >
                    <OfficialIcon
                      src={iconUrl}
                      alt={runeName}
                      fallbackText={String(index + 1)}
                      className="h-full w-full object-contain"
                    />
                  </div>
                  <span className="w-full truncate text-[10px] font-semibold leading-tight text-slate-100">
                    {runeName}
                  </span>
                </div>
              )
            })}
          </div>
        </div>

        {/* Secondary Tree + Stat Shards */}
        <div className="grid grid-cols-2 gap-2">
          <div className={`rounded-xl border p-2 ${secondaryTree.border} ${secondaryTree.bg}`}>
            <div className="mb-1.5 flex items-center gap-1.5">
              <div className="flex h-4 w-4 items-center justify-center rounded-full border border-white/15 bg-[#0b111e] p-0.5">
                <OfficialIcon
                  src={secondaryTreeIconUrl}
                  alt={secondaryTreeLive?.name ?? secondaryTree.name}
                  fallbackText={secondaryTree.name.slice(0, 1)}
                  className="h-full w-full object-contain"
                />
              </div>
              <span
                className={`truncate text-[10px] font-bold tracking-wider uppercase ${secondaryTree.color}`}
              >
                {secondaryTreeLive?.name ?? secondaryTree.name}
              </span>
            </div>
            <div className="space-y-1">
              {runes.secondaryRuneIds.map((runeId, idx) => {
                const liveRune = assets.runesById[runeId]
                const runeName = liveRune?.name ?? runes.secondaryRunes[idx]
                const iconUrl = liveRune ? getRuneIconUrl(liveRune.icon) : null

                return (
                  <div
                    key={`${runeId}-${idx}`}
                    title={runeName}
                    className="flex items-center gap-1.5 rounded-lg border border-slate-800/70 bg-[#0d1424]/85 px-1.5 py-1"
                  >
                    <div
                      className="flex h-5 w-5 shrink-0 items-center justify-center overflow-hidden rounded-full border bg-[#090d16] p-0.5"
                      style={{ borderColor: `${secondaryTree.accent}66` }}
                    >
                      <OfficialIcon
                        src={iconUrl}
                        alt={runeName}
                        fallbackText="•"
                        className="h-full w-full object-contain"
                      />
                    </div>
                    <span className="truncate text-[10px] font-medium text-slate-100">
                      {runeName}
                    </span>
                  </div>
                )
              })}
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#0d1424]/90 p-2">
            <div className="mb-1.5 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
              Fragmentos
            </div>
            <div className="space-y-1">
              {runes.shardIds.map((shardId, i) => {
                const shard = STAT_SHARDS[shardId]
                const shardUrl = getRuneIconUrl(shard.iconPath)
                return (
                  <div
                    key={`${shardId}-${i}`}
                    title={shard.name}
                    className="flex items-center gap-1.5 rounded-lg border border-slate-800/80 bg-[#141d30]/90 px-1.5 py-1 text-[10px] text-slate-200"
                  >
                    <div className="flex h-4 w-4 shrink-0 items-center justify-center overflow-hidden rounded-full border border-[#c8aa6e]/40 bg-[#090d16] p-0.5">
                      <OfficialIcon
                        src={shardUrl}
                        alt={shard.name}
                        fallbackText="+"
                        className="h-full w-full object-contain"
                      />
                    </div>
                    <span className="truncate text-[10px] font-medium">{shard.name}</span>
                  </div>
                )
              })}
            </div>
          </div>
        </div>

        {/* Official Summoner Spells & Skill Order */}
        <div className="grid grid-cols-2 gap-2 rounded-xl border border-slate-800 bg-[#0b111e] p-2">
          <div>
            <div className="text-[9px] font-semibold tracking-wider text-slate-400 uppercase">
              Hechizos
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-1">
              {runes.summonerSpellIds.map((spellId, idx) => {
                const spellLive = assets.summonerSpellsById[spellId]
                const spellName = spellLive?.name ?? runes.summonerSpells[idx]
                const spellIconUrl =
                  spellLive?.iconUrl ?? getSummonerSpellIconUrl(spellId, assets.version)

                return (
                  <div
                    key={spellId}
                    className="flex items-center gap-1 rounded-md border border-slate-800 bg-[#131c30] py-0.5 pr-1.5 pl-0.5"
                    title={spellName}
                  >
                    <div className="h-5 w-5 shrink-0 overflow-hidden rounded border border-[#c8aa6e]/40 bg-slate-900">
                      <OfficialIcon
                        src={spellIconUrl}
                        alt={spellName}
                        fallbackText={spellName.slice(0, 1)}
                        className="h-full w-full object-cover"
                      />
                    </div>
                    <span className="text-[10px] font-semibold text-cyan-100">
                      {spellName}
                    </span>
                  </div>
                )
              })}
            </div>
          </div>
          <div className="flex flex-col justify-center border-l border-slate-800/80 pl-2.5">
            <div className="text-[9px] font-semibold tracking-wider text-slate-400 uppercase">
              Prioridad
            </div>
            <div className="mt-0.5 font-display text-base font-bold tracking-widest text-[#f0e6d2]">
              {runes.skillOrder}
            </div>
          </div>
        </div>

        {/* Playstyle tip */}
        <p
          className="line-clamp-1 rounded-lg border border-slate-800/80 bg-[#0d1424]/70 px-2.5 py-1 text-[10.5px] leading-snug text-slate-300"
          title={runes.playstyleNote}
        >
          <span className="font-semibold text-[#c8aa6e]">Consejo: </span>
          {runes.playstyleNote}
        </p>
      </div>

      {/* Action Buttons (Side-by-side to fit cleanly above the fold) */}
      <div className="mt-2 flex items-center gap-1.5">
        <button
          onClick={handleImportRunes}
          disabled={importing}
          className={`flex min-w-0 flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold tracking-wide transition ${
            isImported
              ? 'border border-emerald-400/50 bg-emerald-500/20 text-emerald-300'
              : isImportError
                ? 'border border-rose-400/50 bg-rose-500/20 text-rose-200'
                : 'bg-gradient-to-r from-[#0ac8b9] to-[#0891b2] text-slate-950 shadow-lg shadow-[#0ac8b9]/20 hover:brightness-110 active:scale-[0.99]'
          }`}
        >
          {importing ? (
            <>
              <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
              <span className="truncate">
                {isDesktop ? 'Enviando (LCU)...' : 'Importando...'}
              </span>
            </>
          ) : isImported ? (
            <>
              <Check className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">
                {lcuConnected ? '¡Activada en LoL!' : '¡Importada!'}
              </span>
            </>
          ) : isImportError ? (
            <>
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">Sin LoL</span>
            </>
          ) : (
            <>
              <Download className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">
                {lcuConnected
                  ? `Importar "${activeVariant.shortLabel}" (LCU)`
                  : `Importar "${activeVariant.shortLabel}"`}
              </span>
            </>
          )}
        </button>

        <button
          onClick={handleCopyRunes}
          title={`Copiar página "${activeVariant.shortLabel}" en texto`}
          aria-label={`Copiar página "${activeVariant.shortLabel}" en texto`}
          className="flex shrink-0 items-center justify-center gap-1 rounded-xl border border-slate-700/90 bg-[#151f33] px-2.5 py-2 text-[11px] font-semibold text-slate-200 transition hover:border-[#c8aa6e]/60 hover:text-[#f0e6d2]"
        >
          {isCopied ? (
            <>
              <Check className="h-3.5 w-3.5 text-emerald-400" />
              <span>OK</span>
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5 text-slate-400" />
              <span>Copiar</span>
            </>
          )}
        </button>
      </div>
    </aside>
  )
}
