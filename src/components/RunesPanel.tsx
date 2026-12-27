import {
  AlertCircle,
  Check,
  Copy,
  Download,
  Loader2,
  RefreshCw,
  Sparkles,
} from 'lucide-react'
import { useMemo, useState } from 'react'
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
    setImporting(true)
    setImportState(null)

    const electronApi = window.hextechElectron
    const pageName = `HextechDraft: ${champion.name} (${activeVariant.shortLabel})`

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
        setImporting(false)

        if (result.ok) {
          setImportState({ key: currentSelectionKey, status: 'success' })
          onNotify(result.message, 'success')
          setTimeout(() => {
            setImportState((curr) =>
              curr?.key === currentSelectionKey ? null : curr
            )
          }, 4000)
          return
        }

        setImportState({ key: currentSelectionKey, status: 'error' })
        onNotify(result.message, 'error')
        setTimeout(() => {
          setImportState((curr) =>
            curr?.key === currentSelectionKey ? null : curr
          )
        }, 4000)
        return
      } catch (err) {
        setImporting(false)
        setImportState({ key: currentSelectionKey, status: 'error' })
        onNotify(
          `No se pudo comunicar con la LCU API: ${err instanceof Error ? err.message : String(err)}`,
          'error'
        )
        return
      }
    }

    // Simulated import fallback when running in standard web browser mode
    setTimeout(() => {
      setImporting(false)
      setImportState({ key: currentSelectionKey, status: 'success' })
      onNotify(
        `Runas "${activeVariant.label}" de ${champion.name} (${runes.keystone}) importadas en modo simulado web. Abre la app de escritorio para enviarlas a tu cliente de LoL.`,
        'info'
      )
      setTimeout(() => {
        setImportState((curr) =>
          curr?.key === currentSelectionKey ? null : curr
        )
      }, 3500)
    }, 550)
  }

  const handleCopyRunes = async () => {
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
    setCopiedKey(currentSelectionKey)
    onNotify(
      `Página "${activeVariant.label}" de ${champion.name} copiada al portapapeles.`,
      'success'
    )
    setTimeout(() => {
      setCopiedKey((curr) => (curr === currentSelectionKey ? null : curr))
    }, 2500)
  }

  return (
    <aside
      className={`flex flex-col rounded-2xl border border-[#c8aa6e]/30 bg-[#11192a]/95 shadow-xl shadow-black/40 ${
        compactMode ? 'p-3.5' : 'p-5 xl:sticky xl:top-20'
      }`}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-3 border-b border-slate-800 pb-3.5">
        <div className="flex items-center gap-3">
          <ChampionAvatar
            champion={champion}
            size={compactMode ? 'md' : 'lg'}
            ringClassName="border-2 border-[#c8aa6e]/80 shadow-md shadow-[#c8aa6e]/15"
          />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] font-bold tracking-wider text-[#0ac8b9] uppercase">
                Tu Pick · Páginas de Runas
              </span>
              {hasRealMetaRunes && (
                <span className="rounded border border-emerald-400/40 bg-emerald-500/15 px-1.5 py-0.2 text-[9px] font-bold text-emerald-300 uppercase">
                  Meta Real
                </span>
              )}
            </div>
            <div className="mt-0.5 flex items-center gap-2">
              <h2
                className={`truncate font-display leading-none font-bold text-[#f0e6d2] ${
                  compactMode ? 'text-xl' : 'text-2xl'
                }`}
              >
                {champion.name}
              </h2>
              <span
                className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ${TIER_STYLES[champion.tier]}`}
              >
                {champion.tier}
              </span>
            </div>
            <p className="mt-0.5 truncate text-xs text-slate-400">
              {champion.title} · {champion.winRate.toFixed(1)}% WR
            </p>
          </div>
        </div>

        <button
          onClick={onOpenChampionChanger}
          className="flex shrink-0 items-center gap-1 rounded-lg border border-slate-700/80 bg-[#0b111e] px-2.5 py-1.5 text-[11px] font-semibold text-slate-300 transition hover:border-[#0ac8b9]/60 hover:text-[#0ac8b9]"
          title="Elegir manualmente otro campeón para ver sus runas"
        >
          <RefreshCw className="h-3 w-3" />
          Cambiar
        </button>
      </div>

      {/* Multi-Rune Page Variant Selector Tabs */}
      <div className="mt-3.5">
        <div className="grid grid-cols-3 gap-1.5 rounded-xl border border-slate-800 bg-[#0b111e] p-1">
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
                className={`relative flex flex-col items-center justify-center rounded-lg px-2 py-2 text-center transition ${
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
        <div className="mt-2.5 rounded-xl border border-slate-800/80 bg-[#0d1424]/90 px-3 py-2 text-[11px] leading-relaxed text-slate-300">
          <div className="flex items-center justify-between gap-2">
            <span className="font-bold text-[#f0e6d2]">{activeVariant.label}</span>
            {laneOpponentName && activeVariant.id === recommendedVariantId && (
              <span className="rounded bg-[#c8aa6e]/15 px-1.5 py-0.2 text-[10px] font-semibold text-[#c8aa6e]">
                Ideal vs {laneOpponentName}
              </span>
            )}
          </div>
          <p className="mt-1 text-slate-400">{activeVariant.whenToPick}</p>
        </div>
      </div>

      {/* Primary Tree */}
      <div className="mt-3 space-y-3">
        <div className={`rounded-xl border p-3 ${primaryTree.border} ${primaryTree.bg}`}>
          <div className="mb-2.5 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="flex h-6 w-6 items-center justify-center rounded-full border border-white/15 bg-[#0b111e] p-1">
                <OfficialIcon
                  src={primaryTreeIconUrl}
                  alt={primaryTreeLive?.name ?? primaryTree.name}
                  fallbackText={primaryTree.name.slice(0, 1)}
                  className="h-full w-full object-contain"
                />
              </div>
              <span className={`text-xs font-bold tracking-wider uppercase ${primaryTree.color}`}>
                {primaryTreeLive?.name ?? primaryTree.name}
              </span>
            </div>
            <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
              Rama Primaria
            </span>
          </div>

          {/* Keystone */}
          <div className="rounded-xl border border-white/10 bg-[#0c1322]/90 p-2.5">
            <div className="flex items-center gap-3">
              <div
                className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 p-0.5 shadow-lg"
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
              <div className="min-w-0">
                <div className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                  Runa Clave
                </div>
                <div className={`truncate font-display text-base font-bold ${primaryTree.color}`}>
                  {runes.keystone}
                </div>
              </div>
            </div>
            <p className="mt-2 text-[11px] leading-relaxed text-slate-300">
              {runes.keystoneDesc}
            </p>
          </div>

          {/* 3 Minor Primary Runes with Official Icons */}
          <div className="mt-2 grid grid-cols-1 gap-1.5">
            {runes.primaryRuneIds.map((runeId, index) => {
              const liveRune = assets.runesById[runeId]
              const runeName = liveRune?.name ?? runes.primaryRunes[index]
              const iconUrl = liveRune ? getRuneIconUrl(liveRune.icon) : null

              return (
                <div
                  key={`${runeId}-${index}`}
                  className="flex items-center gap-2.5 rounded-lg border border-slate-800/80 bg-[#0d1424]/85 px-2.5 py-1.5"
                >
                  <div
                    className="flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-full border bg-[#090d16] p-0.5"
                    style={{ borderColor: `${primaryTree.accent}66` }}
                  >
                    <OfficialIcon
                      src={iconUrl}
                      alt={runeName}
                      fallbackText={String(index + 1)}
                      className="h-full w-full object-contain"
                    />
                  </div>
                  <span className="truncate text-xs font-semibold text-slate-100">
                    {runeName}
                  </span>
                </div>
              )
            })}
          </div>
        </div>

        {/* Secondary Tree + Stat Shards */}
        <div
          className={`grid gap-2.5 ${
            compactMode
              ? 'grid-cols-2'
              : 'grid-cols-1 sm:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2'
          }`}
        >
          <div className={`rounded-xl border p-3 ${secondaryTree.border} ${secondaryTree.bg}`}>
            <div className="mb-2 flex items-center gap-1.5">
              <div className="flex h-5 w-5 items-center justify-center rounded-full border border-white/15 bg-[#0b111e] p-0.5">
                <OfficialIcon
                  src={secondaryTreeIconUrl}
                  alt={secondaryTreeLive?.name ?? secondaryTree.name}
                  fallbackText={secondaryTree.name.slice(0, 1)}
                  className="h-full w-full object-contain"
                />
              </div>
              <span
                className={`truncate text-[11px] font-bold tracking-wider uppercase ${secondaryTree.color}`}
              >
                {secondaryTreeLive?.name ?? secondaryTree.name}
              </span>
            </div>
            <div className="space-y-1.5">
              {runes.secondaryRuneIds.map((runeId, idx) => {
                const liveRune = assets.runesById[runeId]
                const runeName = liveRune?.name ?? runes.secondaryRunes[idx]
                const iconUrl = liveRune ? getRuneIconUrl(liveRune.icon) : null

                return (
                  <div
                    key={`${runeId}-${idx}`}
                    className="flex items-center gap-2 rounded-lg border border-slate-800/70 bg-[#0d1424]/85 px-2 py-1.5"
                  >
                    <div
                      className="flex h-6 w-6 shrink-0 items-center justify-center overflow-hidden rounded-full border bg-[#090d16] p-0.5"
                      style={{ borderColor: `${secondaryTree.accent}66` }}
                    >
                      <OfficialIcon
                        src={iconUrl}
                        alt={runeName}
                        fallbackText="•"
                        className="h-full w-full object-contain"
                      />
                    </div>
                    <span className="truncate text-[11px] font-medium text-slate-100">
                      {runeName}
                    </span>
                  </div>
                )
              })}
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#0d1424]/90 p-3">
            <div className="mb-2 text-[11px] font-bold tracking-wider text-slate-400 uppercase">
              Fragmentos
            </div>
            <div className="space-y-1.5">
              {runes.shardIds.map((shardId, i) => {
                const shard = STAT_SHARDS[shardId]
                const shardUrl = getRuneIconUrl(shard.iconPath)
                return (
                  <div
                    key={`${shardId}-${i}`}
                    className="flex items-center gap-2 rounded-lg border border-slate-800/80 bg-[#141d30]/90 px-2 py-1.5 text-xs text-slate-200"
                  >
                    <div className="flex h-5 w-5 shrink-0 items-center justify-center overflow-hidden rounded-full border border-[#c8aa6e]/40 bg-[#090d16] p-0.5">
                      <OfficialIcon
                        src={shardUrl}
                        alt={shard.name}
                        fallbackText="+"
                        className="h-full w-full object-contain"
                      />
                    </div>
                    <span className="truncate text-[11px] font-medium">{shard.name}</span>
                  </div>
                )
              })}
            </div>
          </div>
        </div>

        {/* Official Summoner Spells & Skill Order */}
        <div className="grid grid-cols-2 gap-2.5 rounded-xl border border-slate-800 bg-[#0b111e] p-3">
          <div>
            <div className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
              Hechizos
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              {runes.summonerSpellIds.map((spellId, idx) => {
                const spellLive = assets.summonerSpellsById[spellId]
                const spellName = spellLive?.name ?? runes.summonerSpells[idx]
                const spellIconUrl =
                  spellLive?.iconUrl ?? getSummonerSpellIconUrl(spellId, assets.version)

                return (
                  <div
                    key={spellId}
                    className="flex items-center gap-1.5 rounded-lg border border-slate-800 bg-[#131c30] py-1 pr-2 pl-1"
                    title={spellName}
                  >
                    <div className="h-6 w-6 shrink-0 overflow-hidden rounded border border-[#c8aa6e]/40 bg-slate-900">
                      <OfficialIcon
                        src={spellIconUrl}
                        alt={spellName}
                        fallbackText={spellName.slice(0, 1)}
                        className="h-full w-full object-cover"
                      />
                    </div>
                    <span className="text-[11px] font-semibold text-cyan-100">
                      {spellName}
                    </span>
                  </div>
                )
              })}
            </div>
          </div>
          <div className="flex flex-col justify-center border-l border-slate-800/80 pl-3">
            <div className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
              Prioridad
            </div>
            <div className="mt-1 font-display text-lg font-bold tracking-widest text-[#f0e6d2]">
              {runes.skillOrder}
            </div>
          </div>
        </div>

        {/* Playstyle tip */}
        <p className="rounded-xl border border-slate-800/80 bg-[#0d1424]/70 px-3 py-2 text-xs leading-relaxed text-slate-300">
          <span className="font-semibold text-[#c8aa6e]">Consejo rápido: </span>
          {runes.playstyleNote}
        </p>
      </div>

      {/* Action Buttons */}
      <div className="mt-3.5 flex flex-col gap-2">
        <button
          onClick={handleImportRunes}
          disabled={importing}
          className={`flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-bold tracking-wide transition ${
            isImported
              ? 'border border-emerald-400/50 bg-emerald-500/20 text-emerald-300'
              : isImportError
                ? 'border border-rose-400/50 bg-rose-500/20 text-rose-200'
                : 'bg-gradient-to-r from-[#0ac8b9] to-[#0891b2] text-slate-950 shadow-lg shadow-[#0ac8b9]/20 hover:brightness-110 active:scale-[0.99]'
          }`}
        >
          {importing ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              {isDesktop ? 'Enviando al cliente de LoL (LCU)...' : 'Importando runas...'}
            </>
          ) : isImported ? (
            <>
              <Check className="h-4 w-4" />
              {lcuConnected
                ? `¡"${activeVariant.shortLabel}" activada en LoL!`
                : `¡"${activeVariant.shortLabel}" importada!`}
            </>
          ) : isImportError ? (
            <>
              <AlertCircle className="h-4 w-4" />
              Cliente de LoL no disponible
            </>
          ) : (
            <>
              <Download className="h-4 w-4" />
              {lcuConnected
                ? `Importar "${activeVariant.shortLabel}" (LCU)`
                : `Importar "${activeVariant.shortLabel}" al cliente`}
            </>
          )}
        </button>

        <button
          onClick={handleCopyRunes}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700/90 bg-[#151f33] px-4 py-2 text-xs font-semibold text-slate-200 transition hover:border-[#c8aa6e]/60 hover:text-[#f0e6d2]"
        >
          {isCopied ? (
            <>
              <Check className="h-3.5 w-3.5 text-emerald-400" />
              ¡Copiado al portapapeles!
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5 text-slate-400" />
              Copiar página &ldquo;{activeVariant.shortLabel}&rdquo; (texto)
            </>
          )}
        </button>
      </div>
    </aside>
  )
}
