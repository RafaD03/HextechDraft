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
    <section
      className={`rounded-2xl border border-slate-800/90 bg-[#11192a]/90 shadow-xl shadow-black/30 ${
        compactMode ? 'p-3.5' : 'p-5'
      }`}
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Crosshair className="h-4 w-4 text-rose-400" />
          <h2 className="font-display text-xl font-bold tracking-wide text-[#f0e6d2]">
            Análisis de Counters
          </h2>
        </div>
        <span className="text-[11px] text-slate-400">
          Haz clic en cualquier campeón enemigo arriba
        </span>
      </div>

      {!enemy ? (
        <div className="rounded-xl border border-dashed border-slate-700/80 bg-[#0b111e]/70 p-6 text-center">
          <ShieldOff className="mx-auto mb-2.5 h-8 w-8 text-slate-600" />
          <p className="text-sm font-medium text-slate-300">
            Ningún campeón enemigo inspeccionado todavía
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Selecciona un enemigo en el draft superior o prueba con uno popular:
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {QUICK_POPULAR_ENEMIES.map((id) => {
              const champ = championsById[id]
              if (!champ) return null
              return (
                <button
                  key={id}
                  onClick={() => onInspectEnemy(id)}
                  className="flex items-center gap-2 rounded-lg border border-slate-800 bg-[#141d30] px-2.5 py-1.5 text-xs font-semibold text-slate-200 transition hover:border-rose-400/60 hover:bg-rose-500/10"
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
          {/* Inspected Enemy Banner */}
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-500/30 bg-gradient-to-r from-rose-500/12 via-[#181a2c] to-[#131b2e] p-3.5">
            <div className="flex items-center gap-3">
              <ChampionAvatar
                champion={enemy}
                size="md"
                ringClassName="border-2 border-rose-400/80"
              />
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-bold tracking-wider text-rose-400 uppercase">
                    Enemigo objetivo
                  </span>
                  <span
                    className={`rounded border px-1.5 py-0.2 text-[10px] font-bold ${TIER_STYLES[enemy.tier]}`}
                  >
                    {enemy.tier}
                  </span>
                </div>
                <h3 className="font-display text-lg font-bold text-white">
                  {enemy.name}{' '}
                  <span className="font-sans text-xs font-normal text-slate-400">
                    ({ROLE_LABELS[enemy.primaryRole]} · {enemy.damageType})
                  </span>
                </h3>
                <p className="flex items-center gap-1 text-xs text-rose-200/80">
                  <Flame className="h-3 w-3 text-rose-400" />
                  Amenaza: {enemy.threatLabel}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-4 text-right">
              <div>
                <div className="text-[10px] text-slate-400 uppercase">Winrate</div>
                <div className="tabular-nums text-sm font-bold text-slate-200">
                  {enemy.winRate.toFixed(1)}%
                </div>
              </div>
              <div>
                <div className="text-[10px] text-slate-400 uppercase">Banrate</div>
                <div className="tabular-nums text-sm font-bold text-rose-300">
                  {enemy.banRate.toFixed(1)}%
                </div>
              </div>
            </div>
          </div>

          {/* Top 3 Counters */}
          <div className={`grid gap-3 ${compactMode ? 'grid-cols-1' : 'md:grid-cols-3'}`}>
            {enemy.counters.map((counter, idx) => {
              const counterChamp = championsById[counter.championId]
              if (!counterChamp) return null
              const isSelected = selectedChampionId === counterChamp.id

              return (
                <div
                  key={counter.championId}
                  className={`flex flex-col justify-between rounded-xl border p-3.5 transition ${
                    isSelected
                      ? 'border-[#0ac8b9]/70 bg-[#0ac8b9]/10'
                      : 'border-slate-800 bg-[#141d30] hover:border-slate-700'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <ChampionAvatar
                          champion={counterChamp}
                          size="sm"
                          ringClassName="border border-emerald-400/50"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[10px] font-bold text-emerald-400">
                              #{idx + 1}
                            </span>
                            <h4 className="truncate font-display text-base font-bold text-white">
                              {counterChamp.name}
                            </h4>
                          </div>
                          <span className="text-[10px] text-slate-400">
                            Dif: {counter.difficulty}
                          </span>
                        </div>
                      </div>

                      <div className="text-right">
                        <div className="tabular-nums text-sm font-bold text-emerald-400">
                          {counter.winRate.toFixed(1)}%
                        </div>
                        <div className="tabular-nums text-[10px] font-semibold text-emerald-300/80">
                          +{counter.delta.toFixed(1)}% WR
                        </div>
                      </div>
                    </div>

                    <p className="mt-2.5 text-xs leading-relaxed text-slate-300">
                      {counter.reason}
                    </p>
                  </div>

                  <button
                    onClick={() => onSelectCounterAsPick(counterChamp.id)}
                    className={`mt-3 flex w-full items-center justify-center gap-1 rounded-lg border py-1.5 text-xs font-semibold transition ${
                      isSelected
                        ? 'border-[#0ac8b9]/50 bg-[#0ac8b9]/20 text-[#0ac8b9]'
                        : 'border-slate-700/80 bg-[#0c1322] text-slate-200 hover:border-[#0ac8b9]/60 hover:text-[#0ac8b9]'
                    }`}
                  >
                    <span>{isSelected ? 'Runas activas' : 'Usar y ver runas'}</span>
                    {!isSelected && <ArrowUpRight className="h-3.5 w-3.5" />}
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
