import { ArrowUpRight, Crosshair, Flame, ShieldOff } from 'lucide-react'
import { ROLE_LABELS, TIER_STYLES } from '../data/constants'
import type { Champion } from '../types/lol'
import { ChampionAvatar } from './ChampionAvatar'

interface EnemyCountersPanelProps {
  inspectedEnemyId: string | null
  selectedChampionId: string
  championsById: Record<string, Champion>
  compactMode?: boolean
  onInspectEnemy: (championId: string) => void
  onSelectCounterAsPick: (championId: string) => void
}

const QUICK_POPULAR_ENEMIES = ['darius', 'leesin', 'ahri', 'jinx', 'thresh']

export function EnemyCountersPanel({
  inspectedEnemyId,
  selectedChampionId,
  championsById,
  compactMode = false,
  onInspectEnemy,
  onSelectCounterAsPick,
}: EnemyCountersPanelProps) {
  const enemy = inspectedEnemyId ? championsById[inspectedEnemyId] ?? null : null

  return (
    <section className="flex flex-col rounded-xl border border-slate-800/90 bg-[#11192a]/90 p-3 shadow-lg shadow-black/25">
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Crosshair className="h-3.5 w-3.5 shrink-0 text-rose-400" />
          <h2 className="font-display text-base font-bold tracking-wide text-[#f0e6d2]">
            Análisis de Counters
          </h2>
        </div>
        {!compactMode && (
          <span className="hidden truncate text-[10px] text-slate-500 sm:inline">
            Clic en un enemigo arriba
          </span>
        )}
      </div>

      {!enemy ? (
        <div className="flex flex-1 flex-col justify-center rounded-lg border border-dashed border-slate-700/80 bg-[#0b111e]/70 p-4 text-center">
          <ShieldOff className="mx-auto mb-2 h-6 w-6 text-slate-600" />
          <p className="text-xs font-medium text-slate-300">
            Ningún enemigo inspeccionado
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            Elige un rival arriba o prueba con uno popular:
          </p>
          <div className="mt-3 flex flex-wrap justify-center gap-1.5">
            {QUICK_POPULAR_ENEMIES.map((id) => {
              const champ = championsById[id]
              if (!champ) return null
              return (
                <button
                  key={id}
                  onClick={() => onInspectEnemy(id)}
                  className="flex items-center gap-1.5 rounded-md border border-slate-800 bg-[#141d30] px-2 py-1 text-[11px] font-semibold text-slate-200 transition hover:border-rose-400/60 hover:bg-rose-500/10"
                >
                  <ChampionAvatar champion={champ} size="xs" />
                  <span>{champ.name}</span>
                </button>
              )
            })}
          </div>
        </div>
      ) : (
        <div>
          {/* Compact Inspected Enemy Banner */}
          <div className="mb-2.5 flex items-center justify-between gap-2 rounded-lg border border-rose-500/30 bg-gradient-to-r from-rose-500/12 via-[#181a2c] to-[#131b2e] p-2">
            <div className="flex min-w-0 items-center gap-2">
              <ChampionAvatar
                champion={enemy}
                size="sm"
                ringClassName="border border-rose-400/80"
              />
              <div className="min-w-0 leading-tight">
                <div className="flex items-center gap-1.5">
                  <h3 className="truncate font-display text-sm font-bold text-white">
                    {enemy.name}
                  </h3>
                  <span
                    className={`rounded border px-1 py-0.2 text-[9px] font-bold ${TIER_STYLES[enemy.tier]}`}
                  >
                    {enemy.tier}
                  </span>
                  <span className="hidden text-[10px] text-slate-400 sm:inline">
                    {ROLE_LABELS[enemy.primaryRole]} · {enemy.damageType}
                  </span>
                </div>
                <p className="mt-0.5 flex items-center gap-1 truncate text-[10px] text-rose-200/85">
                  <Flame className="h-2.5 w-2.5 shrink-0 text-rose-400" />
                  <span className="truncate">{enemy.threatLabel}</span>
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2.5 text-right leading-tight">
              <div>
                <div className="text-[8.5px] font-medium text-slate-400 uppercase">WR</div>
                <div className="tabular-nums text-xs font-bold text-slate-200">
                  {enemy.winRate.toFixed(1)}%
                </div>
              </div>
              <div>
                <div className="text-[8.5px] font-medium text-slate-400 uppercase">BR</div>
                <div className="tabular-nums text-xs font-bold text-rose-300">
                  {enemy.banRate.toFixed(1)}%
                </div>
              </div>
            </div>
          </div>

          {/* Top 3 Counters as Compact Horizontal Rows */}
          <div className="space-y-2">
            {enemy.counters.map((counter, idx) => {
              const counterChamp = championsById[counter.championId]
              if (!counterChamp) return null
              const isSelected = selectedChampionId === counterChamp.id

              return (
                <div
                  key={counter.championId}
                  className={`flex items-center gap-2.5 rounded-lg border p-2.5 transition ${
                    isSelected
                      ? 'border-[#0ac8b9]/70 bg-[#0ac8b9]/10'
                      : 'border-slate-800 bg-[#141d30] hover:border-slate-700'
                  }`}
                >
                  <div className="relative shrink-0">
                    <ChampionAvatar
                      champion={counterChamp}
                      size="sm"
                      ringClassName="border border-emerald-400/50"
                    />
                    <span className="absolute -top-1.5 -left-1.5 flex h-4 min-w-4 items-center justify-center rounded border border-emerald-500/40 bg-[#0b111e] px-0.5 font-display text-[9px] font-bold leading-none text-emerald-400">
                      #{idx + 1}
                    </span>
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <div className="flex min-w-0 items-center gap-1.5">
                        <h4 className="truncate font-display text-sm font-bold text-white">
                          {counterChamp.name}
                        </h4>
                        <span className="shrink-0 text-[9.5px] text-slate-400">
                          Dif: {counter.difficulty}
                        </span>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5 tabular-nums">
                        <span className="text-xs font-bold text-emerald-400">
                          {counter.winRate.toFixed(1)}%
                        </span>
                        <span className="rounded bg-emerald-500/15 px-1 py-0.2 text-[9.5px] font-semibold text-emerald-300">
                          +{counter.delta.toFixed(1)}%
                        </span>
                      </div>
                    </div>

                    <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-slate-300">
                      {counter.reason}
                    </p>
                  </div>

                  <button
                    onClick={() => onSelectCounterAsPick(counterChamp.id)}
                    aria-label={
                      isSelected
                        ? `${counterChamp.name} activo`
                        : `Usar ${counterChamp.name} y ver runas`
                    }
                    className={`flex shrink-0 items-center gap-0.5 rounded-md border px-2 py-1.5 text-[10.5px] font-semibold transition ${
                      isSelected
                        ? 'border-[#0ac8b9]/50 bg-[#0ac8b9]/20 text-[#0ac8b9]'
                        : 'border-slate-700/80 bg-[#0c1322] text-slate-200 hover:border-[#0ac8b9]/60 hover:text-[#0ac8b9]'
                    }`}
                  >
                    <span>{isSelected ? 'Activo' : 'Usar'}</span>
                    {!isSelected && <ArrowUpRight className="h-3 w-3" />}
                  </button>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </section>
  )
}
