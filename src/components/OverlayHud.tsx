import {
  ArrowRight,
  CheckCircle2,
  Coins,
  Lightbulb,
  Package,
  Radio,
  Sparkles,
} from 'lucide-react'
import { ROLE_LABELS } from '../data/constants'
import type { LaneStrategy, LiveGamePhase, OverlayDataSnapshot, PhaseEdge } from '../types/lol'

interface OverlayHudProps {
  data: OverlayDataSnapshot
  shortcut?: string
  showCloseHint?: boolean
}

const SKILL_COLORS: Record<'R' | 'Q' | 'W' | 'E', string> = {
  R: 'border-amber-400/60 bg-amber-500/20 text-amber-200',
  Q: 'border-cyan-400/60 bg-cyan-500/20 text-cyan-200',
  W: 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200',
  E: 'border-indigo-400/60 bg-indigo-500/20 text-indigo-200',
}

const LIVE_PHASE_PILL: Record<LiveGamePhase, { label: string; className: string }> = {
  early: {
    label: 'Early',
    className: 'border-cyan-400/40 bg-cyan-500/15 text-cyan-200',
  },
  mid: {
    label: 'Mid',
    className: 'border-amber-400/40 bg-amber-500/15 text-amber-200',
  },
  late: {
    label: 'Late',
    className: 'border-rose-400/40 bg-rose-500/15 text-rose-200',
  },
}

const COMPLETED_BOOT_IDS = new Set([
  '3006', // Berserker's Greaves
  '3020', // Sorcerer's Shoes
  '3047', // Plated Steelcaps
  '3111', // Mercury's Treads
  '3158', // Ionian Boots of Lucidity
  '3009', // Boots of Swiftness
  '3117', // Mobility Boots
  '3005', // Symbiotic Soles / Synchronized Souls
  '3010',
  '3013',
])

const VERDICT_STYLES: Record<LaneStrategy['verdict'], string> = {
  Favorable: 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200',
  Equilibrado: 'border-cyan-400/50 bg-cyan-500/20 text-cyan-200',
  Exigente: 'border-amber-400/50 bg-amber-500/20 text-amber-200',
}

const PHASE_STYLES: Record<PhaseEdge, string> = {
  Ventaja: 'text-emerald-300 border-emerald-500/35 bg-emerald-500/15',
  Igualado: 'text-slate-300 border-slate-700 bg-slate-800/70',
  Desventaja: 'text-rose-300 border-rose-500/35 bg-rose-500/15',
}

export function OverlayHud({
  data,
  shortcut = 'F8',
  showCloseHint = true,
}: OverlayHudProps) {
  // Filter out items already equipped in live inventory (Live Client Data API)
  const ownedIds = new Set(data.liveGame?.ownedItemIds ?? [])
  const hasAnyCompletedBoots =
    ownedIds.has(data.build.boots.id) ||
    Array.from(ownedIds).some((id) => COMPLETED_BOOT_IDS.has(id))

  const remainingBoots = hasAnyCompletedBoots ? null : data.build.boots
  const remainingCore = data.build.core.filter((item) => !ownedIds.has(item.id))
  const remainingSituational = data.build.situational
    .slice(0, 3)
    .filter((item) => !ownedIds.has(item.id))

  const totalRecommendedCount =
    1 + data.build.core.length + Math.min(3, data.build.situational.length)
  const remainingCount =
    (remainingBoots ? 1 : 0) + remainingCore.length + remainingSituational.length
  const boughtCount = Math.max(0, totalRecommendedCount - remainingCount)

  // Skill progression transition:
  // Level 0-2 -> Nvl 1-3 opening | Level 3-6 -> Maxeo (hasta Nvl 6) | Level 7+ -> hidden
  const liveLevel = data.liveGame?.level ?? 0
  const showEarlySkills = liveLevel < 3 && data.firstThreeLevels?.length === 3
  const showMaxOrder =
    liveLevel >= 3 && liveLevel <= 6 && data.skillMaxOrder?.length > 0
  const livePhase = data.liveGame?.advice?.context?.phase ?? null

  return (
    <div className="w-[316px] select-none overflow-hidden rounded-xl border border-[#c8aa6e]/45 bg-[#090e1a]/90 text-slate-100 shadow-2xl shadow-black/90 backdrop-blur-md">
      {/* Ultra-compact Header */}
      <div className="flex items-center justify-between border-b border-slate-800/90 bg-[#0d1527]/95 px-2.5 py-1.5">
        <div className="flex items-center gap-1.5">
          <img
            src="./logo.png"
            alt="HextechDraft"
            className="h-5 w-5 rounded-md border border-[#c8aa6e]/60 object-cover"
          />
          <span className="font-display text-xs font-bold tracking-wider text-[#f0e6d2]">
            HEXTECH<span className="text-[#0ac8b9]">HUD</span>
          </span>
          <span className="rounded bg-slate-800/90 px-1 py-0.5 text-[8px] font-bold text-slate-300 uppercase">
            {ROLE_LABELS[data.userRole]}
          </span>
        </div>

        {showCloseHint && (
          <div className="flex items-center gap-1 text-[9px] text-slate-400">
            <kbd className="rounded border border-slate-700 bg-slate-900 px-1 py-0.5 font-mono text-[8px] font-bold text-[#0ac8b9]">
              {shortcut}
            </kbd>
            <span>ocultar</span>
          </div>
        )}
      </div>

      <div className="space-y-2 p-2">
        {/* BLOCK 1: Guía vs tu contrincante */}
        <div className="rounded-lg border border-slate-800/90 bg-[#10192c]/85 p-2">
          <div className="flex items-center justify-between gap-1.5">
            <div className="flex min-w-0 items-center gap-1.5">
              <img
                src={data.myChampion.iconUrl}
                alt={data.myChampion.name}
                className="h-7 w-7 shrink-0 rounded-md border border-[#0ac8b9] object-cover"
              />
              {data.laneOpponent ? (
                <>
                  <span className="font-display text-[10px] font-bold text-[#c8aa6e]">
                    VS
                  </span>
                  <img
                    src={data.laneOpponent.iconUrl}
                    alt={data.laneOpponent.name}
                    className="h-7 w-7 shrink-0 rounded-md border border-rose-400/80 object-cover"
                  />
                  <div className="min-w-0">
                    <div className="truncate font-display text-xs font-bold text-white">
                      {data.myChampion.name}{' '}
                      <span className="text-slate-400">vs</span> {data.laneOpponent.name}
                    </div>
                    {data.strategy && (
                      <div className="truncate text-[9px] font-semibold text-[#c8aa6e]">
                        {data.strategy.playstyleBadge}
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <div className="min-w-0">
                  <div className="truncate font-display text-xs font-bold text-white">
                    {data.myChampion.name}
                  </div>
                  <div className="text-[9px] text-slate-400">
                    Sin rival de línea asignado
                  </div>
                </div>
              )}
            </div>

            {data.strategy && (
              <span
                className={`shrink-0 rounded border px-1.5 py-0.5 text-[8px] font-bold ${VERDICT_STYLES[data.strategy.verdict]}`}
              >
                {data.strategy.verdict}
              </span>
            )}
          </div>

          {data.strategy && (
            <>
              <div className="mt-1.5 grid grid-cols-3 gap-1">
                {(
                  [
                    { label: 'Early', val: data.strategy.phases.early },
                    { label: 'Mid', val: data.strategy.phases.mid },
                    { label: 'Late', val: data.strategy.phases.late },
                  ] as const
                ).map((p) => (
                  <div
                    key={p.label}
                    className={`rounded border px-1 py-0.5 text-center text-[9px] font-bold ${PHASE_STYLES[p.val]}`}
                  >
                    <span className="opacity-75">{p.label}:</span> {p.val}
                  </div>
                ))}
              </div>

              <ul className="mt-1.5 space-y-1">
                {data.strategy.tips.slice(0, 2).map((tip, i) => (
                  <li
                    key={i}
                    className="flex items-start gap-1 text-[9.5px] leading-snug text-slate-300"
                  >
                    <Lightbulb className="mt-0.5 h-2.5 w-2.5 shrink-0 text-[#0ac8b9]" />
                    <span className="line-clamp-2">{tip}</span>
                  </li>
                ))}
              </ul>
            </>
          )}

          {/* Auto-transitioning Skill Strip: Nvl 1–3 (<3) -> Maxeo (3–6) -> hidden (7+) */}
          {showEarlySkills && (
            <div className="mt-2 flex items-center justify-between gap-1.5 border-t border-slate-800/80 pt-1.5">
              <span className="flex items-center gap-1 text-[8.5px] font-bold tracking-wider text-slate-300 uppercase">
                <Sparkles className="h-2.5 w-2.5 text-[#0ac8b9]" />
                Nvl 1–3
              </span>
              <div className="flex items-center gap-1">
                {data.firstThreeLevels.map((sk, idx) => {
                  const stepLvl = idx + 1
                  const alreadyLeveled = liveLevel > stepLvl
                  const isCurrentLvl = liveLevel === stepLvl
                  return (
                    <div key={`${sk}-${idx}`} className="flex items-center gap-1">
                      <span
                        className={`text-[8px] font-semibold ${
                          isCurrentLvl
                            ? 'text-[#0ac8b9]'
                            : alreadyLeveled
                              ? 'text-slate-600'
                              : 'text-slate-400'
                        }`}
                      >
                        {stepLvl}
                      </span>
                      <span
                        className={`flex h-4.5 w-4.5 items-center justify-center rounded border font-display text-[10px] font-bold transition ${
                          SKILL_COLORS[sk]
                        } ${
                          alreadyLeveled
                            ? 'opacity-40'
                            : isCurrentLvl
                              ? 'ring-1 ring-[#0ac8b9]'
                              : ''
                        }`}
                      >
                        {sk}
                      </span>
                      {idx < 2 && <ArrowRight className="h-2.5 w-2.5 text-slate-600" />}
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {showMaxOrder && (
            <div className="mt-2 flex items-center justify-between gap-1.5 border-t border-slate-800/80 pt-1.5">
              <span className="flex items-center gap-1 text-[8.5px] font-bold tracking-wider text-slate-300 uppercase">
                <Sparkles className="h-2.5 w-2.5 text-amber-300" />
                Maxeo
                <span className="font-normal tracking-normal text-slate-500 normal-case">
                  hasta Nvl 6
                </span>
              </span>
              <div className="flex items-center gap-0.5">
                {data.skillMaxOrder.map((sk, idx) => (
                  <div key={`${sk}-${idx}`} className="flex items-center gap-0.5">
                    <span
                      className={`flex h-4.5 w-4.5 items-center justify-center rounded border font-display text-[10px] font-bold ${SKILL_COLORS[sk]}`}
                    >
                      {sk}
                    </span>
                    {idx < data.skillMaxOrder.length - 1 && (
                      <span className="px-0.5 text-[9px] font-bold text-slate-500">
                        &gt;
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* BLOCK 2: Build recomendada (Siguiente objeto en vivo + Botas, Core y Situacionales restantes) */}
        <div className="rounded-lg border border-slate-800/90 bg-[#10192c]/85 p-2">
          <div className="mb-1.5 flex items-center justify-between gap-1.5">
            <span className="flex items-center gap-1 text-[9.5px] font-bold tracking-wider text-[#f0e6d2] uppercase">
              <Package className="h-3 w-3 text-[#c8aa6e]" />
              Build Recomendada
            </span>
            <div className="flex items-center gap-1">
              {boughtCount > 0 && (
                <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[8px] font-bold text-emerald-300">
                  {boughtCount} ya comprados
                </span>
              )}
              {livePhase && (
                <span
                  className={`rounded border px-1.5 py-0.5 text-[8px] font-bold tracking-wide uppercase ${LIVE_PHASE_PILL[livePhase].className}`}
                >
                  {LIVE_PHASE_PILL[livePhase].label}
                </span>
              )}
              {data.liveGame && (
                <span className="flex items-center gap-0.5 rounded bg-[#090e1a] px-1.5 py-0.5 text-[9px] font-bold text-[#c8aa6e]">
                  <Coins className="h-2.5 w-2.5" />
                  {data.liveGame.currentGold.toLocaleString('es-ES')}g
                </span>
              )}
            </div>
          </div>

          {/* Live Next-Item Advisor */}
          {data.liveGame && (
            <div className="mb-2 rounded-lg border border-[#c8aa6e]/50 bg-gradient-to-br from-[#18243b]/95 via-[#10192c]/95 to-[#0d1526]/95 p-1.5">
              <div className="mb-1 flex items-center justify-between gap-1">
                <span className="flex items-center gap-1 text-[8.5px] font-bold tracking-wider text-[#c8aa6e] uppercase">
                  <Radio
                    className={`h-2.5 w-2.5 ${
                      data.liveGame.isSimulated
                        ? 'text-amber-300'
                        : 'animate-pulse text-emerald-400'
                    }`}
                  />
                  Siguiente compra
                </span>
                {data.liveGame.advice.primary.canAfford ? (
                  <span className="inline-flex items-center gap-0.5 rounded bg-emerald-500/20 px-1 py-0.2 text-[8px] font-bold text-emerald-300">
                    <CheckCircle2 className="h-2.5 w-2.5" />
                    ¡LISTO!
                  </span>
                ) : (
                  <span className="tabular-nums rounded bg-slate-800 px-1 py-0.2 text-[8px] font-bold text-amber-300">
                    -{data.liveGame.advice.primary.goldNeeded}g
                  </span>
                )}
              </div>

              <div className="flex items-start gap-2">
                <img
                  src={data.liveGame.advice.primary.item.iconUrl}
                  alt={data.liveGame.advice.primary.item.name}
                  className="h-8 w-8 shrink-0 rounded-md border border-[#c8aa6e]/80 object-cover"
                />
                <div className="min-w-0 flex-1">
                  <div className="truncate font-display text-[11px] font-bold text-white">
                    {data.liveGame.advice.primary.item.name}
                  </div>
                  <p className="mt-0.5 line-clamp-2 text-[9px] leading-snug text-slate-300">
                    {data.liveGame.advice.primary.reason}
                  </p>
                </div>
              </div>

              <div className="mt-1 flex items-center justify-between gap-1.5 border-t border-slate-800/80 pt-1">
                <div className="flex min-w-0 items-center gap-1">
                  <img
                    src={data.liveGame.advice.alternative.item.iconUrl}
                    alt={data.liveGame.advice.alternative.item.name}
                    className="h-4 w-4 shrink-0 rounded border border-slate-700 object-cover"
                  />
                  <span className="truncate text-[8.5px] text-slate-300">
                    <strong className="text-slate-400">Alt:</strong>{' '}
                    {data.liveGame.advice.alternative.item.name}
                  </span>
                </div>
                <span className="tabular-nums shrink-0 text-[8.5px] font-semibold text-[#c8aa6e]">
                  {data.liveGame.advice.alternative.item.gold}g
                </span>
              </div>
            </div>
          )}

          {/* Remaining Unbought Boots + Core + Situational */}
          {remainingCount === 0 ? (
            <div className="flex items-center justify-center gap-1.5 rounded-md border border-emerald-500/35 bg-emerald-500/10 py-1.5 text-[10px] font-semibold text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>¡Build recomendada completada!</span>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-1.5">
              {remainingBoots && (
                <>
                  <div className="flex flex-col items-center">
                    <img
                      src={remainingBoots.iconUrl}
                      alt={remainingBoots.name}
                      title={remainingBoots.name}
                      className="h-7 w-7 rounded-md border border-cyan-400/55 object-cover"
                    />
                    <span className="mt-0.5 text-[7.5px] font-semibold text-cyan-300">
                      Botas
                    </span>
                  </div>
                  {(remainingCore.length > 0 || remainingSituational.length > 0) && (
                    <div className="h-6 w-px bg-slate-800" />
                  )}
                </>
              )}

              {remainingCore.length > 0 && (
                <>
                  <div className="flex items-center gap-1">
                    {remainingCore.map((item) => (
                      <div key={item.id} className="flex flex-col items-center">
                        <img
                          src={item.iconUrl}
                          alt={item.name}
                          title={item.name}
                          className="h-7 w-7 rounded-md border border-[#c8aa6e]/55 object-cover"
                        />
                        <span className="mt-0.5 text-[7.5px] font-medium text-slate-400">
                          Core
                        </span>
                      </div>
                    ))}
                  </div>
                  {remainingSituational.length > 0 && (
                    <div className="h-6 w-px bg-slate-800" />
                  )}
                </>
              )}

              {remainingSituational.length > 0 && (
                <div className="flex items-center gap-1">
                  {remainingSituational.map((item) => (
                    <div key={item.id} className="flex flex-col items-center">
                      <img
                        src={item.iconUrl}
                        alt={item.name}
                        title={`${item.name} (${item.tag ?? 'Situacional'})`}
                        className="h-7 w-7 rounded-md border border-rose-400/45 object-cover"
                      />
                      <span className="mt-0.5 max-w-[34px] truncate text-[7.5px] font-semibold text-rose-300">
                        {(item.tag || 'Sit.').replace('Anti-', 'No-')}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
