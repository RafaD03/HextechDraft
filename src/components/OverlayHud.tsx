import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Coins,
  Flame,
  Lightbulb,
  Package,
  Radar,
  Radio,
  Shuffle,
  Sparkles,
  Star,
  TrendingUp,
} from 'lucide-react'
import { ROLE_LABELS } from '../data/constants'
import type {
  LaneStrategy,
  OverlayDataSnapshot,
  PhaseEdge,
  ScoutBadgeType,
} from '../types/lol'

interface OverlayHudProps {
  data: OverlayDataSnapshot
  shortcut?: string
  showCloseHint?: boolean
}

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

const SKILL_COLORS: Record<'R' | 'Q' | 'W' | 'E', string> = {
  R: 'border-amber-400/70 bg-amber-500/25 text-amber-200',
  Q: 'border-cyan-400/60 bg-cyan-500/20 text-cyan-200',
  W: 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200',
  E: 'border-indigo-400/60 bg-indigo-500/20 text-indigo-200',
}

const SCOUT_BADGE_COLORS: Record<ScoutBadgeType, string> = {
  otp: 'border-amber-400/50 bg-amber-500/20 text-amber-200',
  winstreak: 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200',
  tilted: 'border-rose-500/50 bg-rose-500/20 text-rose-200',
  autofill: 'border-orange-400/50 bg-orange-500/20 text-orange-200',
  high_wr: 'border-cyan-400/50 bg-cyan-500/20 text-cyan-200',
}

function ScoutIcon({ type }: { type: ScoutBadgeType }) {
  switch (type) {
    case 'otp':
      return <Star className="h-2.5 w-2.5 fill-amber-300 text-amber-300" />
    case 'winstreak':
      return <Flame className="h-2.5 w-2.5 text-emerald-300" />
    case 'tilted':
      return <AlertTriangle className="h-2.5 w-2.5 text-rose-300" />
    case 'autofill':
      return <Shuffle className="h-2.5 w-2.5 text-orange-300" />
    case 'high_wr':
      return <TrendingUp className="h-2.5 w-2.5 text-cyan-300" />
  }
}

export function OverlayHud({
  data,
  shortcut = 'F8',
  showCloseHint = true,
}: OverlayHudProps) {
  const skillGuide = data.strategy?.skillGuide ?? data.fallbackSkillGuide

  return (
    <div className="w-[374px] select-none overflow-hidden rounded-2xl border border-[#c8aa6e]/45 bg-[#090e1a]/88 text-slate-100 shadow-2xl shadow-black/90 backdrop-blur-md">
      {/* Compact Header */}
      <div className="flex items-center justify-between border-b border-slate-800/90 bg-[#0d1527]/90 px-3.5 py-2.5">
        <div className="flex items-center gap-2">
          <img
            src="./logo.png"
            alt="HextechDraft"
            className="h-6 w-6 rounded-lg border border-[#c8aa6e]/60 object-cover"
          />
          <span className="font-display text-sm font-bold tracking-wider text-[#f0e6d2]">
            HEXTECH<span className="text-[#0ac8b9]">HUD</span>
          </span>
          <span className="rounded bg-slate-800/90 px-1.5 py-0.5 text-[9px] font-bold text-slate-300 uppercase">
            {ROLE_LABELS[data.userRole]}
          </span>
        </div>

        {showCloseHint && (
          <div className="flex items-center gap-1 text-[10px] text-slate-400">
            <kbd className="rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 font-mono text-[9px] font-bold text-[#0ac8b9]">
              {shortcut}
            </kbd>
            <span>ocultar</span>
          </div>
        )}
      </div>

      <div className="space-y-2.5 p-3">
        {/* 1. Match-up & Tactical Plan */}
        <div className="rounded-xl border border-slate-800/90 bg-[#10192c]/85 p-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <img
                src={data.myChampion.iconUrl}
                alt={data.myChampion.name}
                className="h-9 w-9 rounded-lg border-2 border-[#0ac8b9] object-cover"
              />
              {data.laneOpponent ? (
                <>
                  <span className="font-display text-xs font-bold text-[#c8aa6e]">VS</span>
                  <img
                    src={data.laneOpponent.iconUrl}
                    alt={data.laneOpponent.name}
                    className="h-9 w-9 rounded-lg border-2 border-rose-400/80 object-cover"
                  />
                  <div className="min-w-0">
                    <div className="truncate font-display text-sm font-bold text-white">
                      {data.myChampion.name}{' '}
                      <span className="text-slate-400">vs</span> {data.laneOpponent.name}
                    </div>
                    {data.strategy && (
                      <div className="truncate text-[10px] font-semibold text-[#c8aa6e]">
                        {data.strategy.playstyleBadge}
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <div>
                  <div className="font-display text-sm font-bold text-white">
                    {data.myChampion.name}
                  </div>
                  <div className="text-[10px] text-slate-400">Sin rival directo asignado</div>
                </div>
              )}
            </div>

            {data.strategy && (
              <span
                className={`shrink-0 rounded border px-1.5 py-0.5 text-[9px] font-bold ${VERDICT_STYLES[data.strategy.verdict]}`}
              >
                {data.strategy.verdict}
              </span>
            )}
          </div>

          {data.strategy && (
            <>
              <div className="mt-2 grid grid-cols-3 gap-1.5">
                {(
                  [
                    { label: 'Early', val: data.strategy.phases.early },
                    { label: 'Mid', val: data.strategy.phases.mid },
                    { label: 'Late', val: data.strategy.phases.late },
                  ] as const
                ).map((p) => (
                  <div
                    key={p.label}
                    className={`rounded-md border px-1.5 py-1 text-center text-[10px] font-bold ${PHASE_STYLES[p.val]}`}
                  >
                    <span className="opacity-75">{p.label}:</span> {p.val}
                  </div>
                ))}
              </div>

              <ul className="mt-2 space-y-1">
                {data.strategy.tips.slice(0, 2).map((tip, i) => (
                  <li
                    key={i}
                    className="flex items-start gap-1.5 text-[10px] leading-snug text-slate-300"
                  >
                    <Lightbulb className="mt-0.5 h-3 w-3 shrink-0 text-[#0ac8b9]" />
                    <span className="line-clamp-2">{tip}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>

        {/* 2. Skill Order (1-3 + Max Order) */}
        <div className="rounded-xl border border-slate-800/90 bg-[#10192c]/85 p-2.5">
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="flex items-center gap-1 text-[10px] font-bold tracking-wider text-[#f0e6d2] uppercase">
              <Sparkles className="h-3 w-3 text-[#0ac8b9]" />
              Habilidades
            </span>
            <span className="truncate rounded bg-[#0ac8b9]/15 px-1.5 py-0.5 text-[9px] font-semibold text-[#7cece2]">
              {skillGuide.adaptationTag}
            </span>
          </div>

          <div className="flex items-center justify-between gap-2">
            {/* 1-3 */}
            <div className="flex items-center gap-1">
              {skillGuide.firstThreeLevels.map((sk, idx) => (
                <div key={`${sk}-${idx}`} className="flex items-center gap-1">
                  <span className="text-[9px] text-slate-500">{idx + 1}</span>
                  <span
                    className={`flex h-5 w-5 items-center justify-center rounded border font-display text-xs font-bold ${SKILL_COLORS[sk]}`}
                  >
                    {sk}
                  </span>
                  {idx < 2 && <ArrowRight className="h-2.5 w-2.5 text-slate-600" />}
                </div>
              ))}
            </div>

            <div className="h-5 w-px bg-slate-800" />

            {/* Max order */}
            <div className="flex items-center gap-1">
              {skillGuide.maxOrder.map((sk, idx) => (
                <div key={`${sk}-${idx}`} className="flex items-center gap-1">
                  <span
                    className={`flex h-5 w-5 items-center justify-center rounded border font-display text-xs font-bold ${SKILL_COLORS[sk]}`}
                  >
                    {sk}
                  </span>
                  {idx < skillGuide.maxOrder.length - 1 && (
                    <span className="text-[10px] text-slate-500">&gt;</span>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* 3. Live Next-Item Advisor Block (highlighted whenever in-game or simulating!) */}
        {data.liveGame && (
          <div className="rounded-xl border border-[#c8aa6e]/55 bg-gradient-to-br from-[#18243b]/95 via-[#10192c]/95 to-[#0d1526]/95 p-2.5 shadow-lg">
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="flex items-center gap-1 text-[10px] font-bold tracking-wider text-[#c8aa6e] uppercase">
                <Radio
                  className={`h-3 w-3 ${
                    data.liveGame.isSimulated
                      ? 'text-amber-300'
                      : 'animate-pulse text-emerald-400'
                  }`}
                />
                Siguiente Objeto en Vivo
              </span>
              <span className="flex items-center gap-1 rounded bg-[#090e1a] px-1.5 py-0.5 text-[10px] font-bold text-[#c8aa6e]">
                <Coins className="h-3 w-3" />
                {data.liveGame.currentGold.toLocaleString('es-ES')}g
              </span>
            </div>

            {/* Primary Live Recommendation */}
            <div className="flex items-start gap-2.5 rounded-lg border border-[#c8aa6e]/35 bg-[#0b1222]/90 p-2">
              <img
                src={data.liveGame.advice.primary.item.iconUrl}
                alt={data.liveGame.advice.primary.item.name}
                className="h-10 w-10 shrink-0 rounded-lg border-2 border-[#c8aa6e]/80 object-cover"
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-1">
                  <span className="truncate font-display text-xs font-bold text-white">
                    {data.liveGame.advice.primary.item.name}
                  </span>
                  {data.liveGame.advice.primary.canAfford ? (
                    <span className="inline-flex shrink-0 items-center gap-0.5 rounded bg-emerald-500/20 px-1 py-0.2 text-[8px] font-bold text-emerald-300">
                      <CheckCircle2 className="h-2.5 w-2.5" />
                      ¡LISTO!
                    </span>
                  ) : (
                    <span className="tabular-nums shrink-0 rounded bg-slate-800 px-1 py-0.2 text-[8px] font-bold text-amber-300">
                      -{data.liveGame.advice.primary.goldNeeded}g
                    </span>
                  )}
                </div>
                <p className="mt-0.5 line-clamp-2 text-[9px] leading-snug text-slate-300">
                  {data.liveGame.advice.primary.reason}
                </p>
              </div>
            </div>

            {/* Alternative Live Option */}
            <div className="mt-1.5 flex items-center justify-between gap-2 rounded-lg border border-slate-800/80 bg-[#0b1222]/70 px-2 py-1">
              <div className="flex min-w-0 items-center gap-1.5">
                <img
                  src={data.liveGame.advice.alternative.item.iconUrl}
                  alt={data.liveGame.advice.alternative.item.name}
                  className="h-5 w-5 shrink-0 rounded border border-slate-700 object-cover"
                />
                <span className="truncate text-[9px] text-slate-300">
                  <strong className="text-slate-400">Alt:</strong>{' '}
                  {data.liveGame.advice.alternative.item.name}
                </span>
              </div>
              <span className="tabular-nums shrink-0 text-[9px] font-semibold text-[#c8aa6e]">
                {data.liveGame.advice.alternative.item.gold}g
              </span>
            </div>
          </div>
        )}

        {/* 4. Recommended Build (Boots + Core + Situational) */}
        <div className="rounded-xl border border-slate-800/90 bg-[#10192c]/85 p-2.5">
          <div className="mb-2 flex items-center justify-between">
            <span className="flex items-center gap-1 text-[10px] font-bold tracking-wider text-[#f0e6d2] uppercase">
              <Package className="h-3 w-3 text-[#c8aa6e]" />
              Build Recomendada
            </span>
            <span className="text-[9px] text-slate-400">Botas · Core · Situacional</span>
          </div>

          <div className="flex items-center justify-between gap-1.5">
            {/* Boots */}
            <div className="flex flex-col items-center">
              <img
                src={data.build.boots.iconUrl}
                alt={data.build.boots.name}
                title={data.build.boots.name}
                className="h-9 w-9 rounded-lg border border-cyan-400/50 object-cover"
              />
              <span className="mt-0.5 text-[8px] font-semibold text-cyan-300">Botas</span>
            </div>

            <div className="h-8 w-px bg-slate-800" />

            {/* Core 3 */}
            <div className="flex items-center gap-1.5">
              {data.build.core.map((item) => (
                <div key={item.id} className="flex flex-col items-center">
                  <img
                    src={item.iconUrl}
                    alt={item.name}
                    title={item.name}
                    className="h-9 w-9 rounded-lg border border-[#c8aa6e]/50 object-cover"
                  />
                  <span className="mt-0.5 text-[8px] font-medium text-slate-400">Core</span>
                </div>
              ))}
            </div>

            <div className="h-8 w-px bg-slate-800" />

            {/* Situational 3 */}
            <div className="flex items-center gap-1.5">
              {data.build.situational.slice(0, 3).map((item) => (
                <div key={item.id} className="flex flex-col items-center">
                  <img
                    src={item.iconUrl}
                    alt={item.name}
                    title={`${item.name} (${item.tag ?? 'Situacional'})`}
                    className="h-9 w-9 rounded-lg border border-rose-400/45 object-cover"
                  />
                  <span className="mt-0.5 max-w-[38px] truncate text-[8px] font-semibold text-rose-300">
                    {(item.tag || 'Sit.').replace('Anti-', 'No-')}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* 4. Quick Enemy Scouting Summary */}
        {data.enemyScouts.length > 0 && (
          <div className="rounded-xl border border-slate-800/90 bg-[#10192c]/85 p-2.5">
            <div className="mb-1.5 flex items-center justify-between">
              <span className="flex items-center gap-1 text-[10px] font-bold tracking-wider text-rose-300 uppercase">
                <Radar className="h-3 w-3 text-rose-400" />
                Scouting Rival
              </span>
              <span className="text-[9px] text-slate-400">
                {data.lcuConnected ? 'LCU en vivo' : 'Vista previa'}
              </span>
            </div>

            <div className="space-y-1.5">
              {data.enemyScouts.slice(0, 5).map((enemy, idx) => (
                <div
                  key={`${enemy.role}-${enemy.summonerName}-${idx}`}
                  className="flex items-center justify-between gap-2 rounded-lg border border-slate-800/70 bg-[#0b111e]/85 px-2 py-1"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    {enemy.championIconUrl ? (
                      <img
                        src={enemy.championIconUrl}
                        alt={enemy.championName ?? enemy.role}
                        className="h-6 w-6 shrink-0 rounded border border-rose-500/45 object-cover"
                      />
                    ) : (
                      <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded border border-slate-700 bg-slate-900 text-[9px] font-bold text-slate-400 uppercase">
                        {enemy.role.slice(0, 3)}
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="truncate text-[10px] font-bold text-slate-100">
                        {enemy.championName || ROLE_LABELS[enemy.role]}{' '}
                        <span className="font-normal text-slate-400">
                          · {enemy.summonerName.split('#')[0]}
                        </span>
                      </div>
                      <div className="truncate text-[9px] text-slate-400">
                        {enemy.rank} ·{' '}
                        <span
                          className={
                            enemy.winRate >= 55
                              ? 'font-semibold text-emerald-300'
                              : enemy.winRate <= 47
                                ? 'font-semibold text-rose-300'
                                : 'text-slate-300'
                          }
                        >
                          {enemy.winRate}% WR
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    {enemy.badges.slice(0, 2).map((b, bi) => (
                      <span
                        key={`${b.type}-${bi}`}
                        className={`inline-flex items-center gap-0.5 rounded border px-1 py-0.2 text-[8px] font-bold ${SCOUT_BADGE_COLORS[b.type]}`}
                      >
                        <ScoutIcon type={b.type} />
                        {b.label.replace('Posible ', '')}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
