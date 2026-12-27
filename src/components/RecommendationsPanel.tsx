import { CheckCircle2, Sparkles, Star, Swords, Trophy } from 'lucide-react'
import { getRuneIconUrl, ROLE_LABELS, TIER_STYLES } from '../data/constants'
import type { DDragonRuneItem, Recommendation, Role } from '../types/lol'
import { ChampionAvatar } from './ChampionAvatar'
import { RoleIcon } from './RoleIcon'

interface RecommendationsPanelProps {
  userRole: Role
  recommendations: Recommendation[]
  runesById: Record<number, DDragonRuneItem>
  selectedChampionId: string
  compactMode?: boolean
  poolCountForRole: number
  prioritizePool: boolean
  onTogglePrioritizePool: () => void
  onOpenPoolModal: () => void
  onSelectChampion: (championId: string) => void
  pickedEnemyCount: number
}

const RANK_BADGE_STYLES = [
  'border-amber-400/60 bg-gradient-to-r from-amber-500/25 to-yellow-500/15 text-amber-200',
  'border-cyan-400/40 bg-cyan-500/15 text-cyan-200',
  'border-slate-600/60 bg-slate-700/30 text-slate-300',
]

export function RecommendationsPanel({
  userRole,
  recommendations,
  runesById,
  selectedChampionId,
  compactMode = false,
  poolCountForRole,
  prioritizePool,
  onTogglePrioritizePool,
  onOpenPoolModal,
  onSelectChampion,
  pickedEnemyCount,
}: RecommendationsPanelProps) {
  return (
    <section
      className={`flex flex-col rounded-2xl border border-slate-800/90 bg-[#11192a]/90 shadow-xl shadow-black/30 ${
        compactMode ? 'p-3.5' : 'p-5'
      }`}
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <Trophy className="h-4 w-4 text-[#c8aa6e]" />
            <h2 className="font-display text-xl font-bold tracking-wide text-[#f0e6d2]">
              Top 3 Mejores Picks para {ROLE_LABELS[userRole]}
            </h2>
          </div>
          <p className="mt-0.5 text-xs text-slate-400">
            {pickedEnemyCount > 0
              ? `Calculado según tus ${pickedEnemyCount} enemigo${pickedEnemyCount > 1 ? 's' : ''} seleccionado${pickedEnemyCount > 1 ? 's' : ''} y sinergia de composición.`
              : 'Mejores opciones blind-pick del parche. Añade enemigos arriba para recomendaciones de counter.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {poolCountForRole > 0 ? (
            <button
              onClick={onTogglePrioritizePool}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-bold transition ${
                prioritizePool
                  ? 'border-amber-400/60 bg-amber-500/15 text-amber-200'
                  : 'border-slate-700 bg-[#0b111e] text-slate-400 hover:text-slate-200'
              }`}
              title="Priorizar los campeones de tu Champion Pool en las sugerencias"
            >
              <Star
                className={`h-3.5 w-3.5 ${
                  prioritizePool ? 'fill-amber-300 text-amber-300' : 'text-slate-500'
                }`}
              />
              <span>Priorizar Mi Pool ({poolCountForRole})</span>
            </button>
          ) : (
            <button
              onClick={onOpenPoolModal}
              className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-amber-400/40 bg-amber-500/[0.06] px-2.5 py-1.5 text-xs font-semibold text-amber-200 transition hover:bg-amber-500/15"
            >
              <Star className="h-3.5 w-3.5 text-amber-300" />
              <span>Configurar Mi Pool</span>
            </button>
          )}
          <div className="flex items-center gap-1.5 rounded-lg border border-slate-800 bg-[#0b111e] px-2.5 py-1.5 text-xs font-semibold text-slate-300">
            <RoleIcon role={userRole} className="h-3.5 w-3.5 text-[#0ac8b9]" />
            <span>{ROLE_LABELS[userRole]}</span>
          </div>
        </div>
      </div>

      <div className="space-y-3">
        {recommendations.map((rec, index) => {
          const isSelected = selectedChampionId === rec.champion.id
          const isTopPick = index === 0
          const keystoneMeta = runesById[rec.champion.runes.keystoneId]

          return (
            <article
              key={rec.champion.id}
              onClick={() => onSelectChampion(rec.champion.id)}
              className={`group relative cursor-pointer rounded-xl border transition-all ${
                compactMode ? 'p-3' : 'p-4'
              } ${
                isSelected
                  ? 'border-[#0ac8b9] bg-gradient-to-r from-[#0ac8b9]/12 via-[#152238] to-[#131d31] shadow-lg shadow-[#0ac8b9]/10'
                  : isTopPick
                    ? 'border-[#c8aa6e]/40 bg-[#151f33] hover:border-[#c8aa6e]/80 hover:bg-[#19253d]'
                    : 'border-slate-800 bg-[#141d2f] hover:border-slate-600 hover:bg-[#182339]'
              }`}
            >
              <div className="flex flex-col gap-3.5 sm:flex-row sm:items-start">
                {/* Champion Portrait & Rank */}
                <div className="flex items-center gap-3.5 sm:block">
                  <div className="relative">
                    <ChampionAvatar
                      champion={rec.champion}
                      size="lg"
                      ringClassName={
                        isSelected
                          ? 'border-2 border-[#0ac8b9]'
                          : isTopPick
                            ? 'border-2 border-[#c8aa6e]/80'
                            : 'border border-slate-700'
                      }
                    />
                    <span
                      className={`absolute -top-2 -left-2 flex h-6 min-w-6 items-center justify-center rounded-md border px-1.5 font-display text-xs font-bold shadow ${RANK_BADGE_STYLES[index]}`}
                    >
                      #{index + 1}
                    </span>
                  </div>

                  {/* Mobile title header */}
                  <div className="flex-1 sm:hidden">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <h3 className="font-display text-lg font-bold text-white">
                        {rec.champion.name}
                      </h3>
                      {rec.inPool && (
                        <span className="inline-flex items-center gap-0.5 rounded border border-amber-400/55 bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-200">
                          <Star className="h-2.5 w-2.5 fill-amber-300 text-amber-300" />
                          Pool
                        </span>
                      )}
                      <span
                        className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ${TIER_STYLES[rec.champion.tier]}`}
                      >
                        {rec.champion.tier}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400">{rec.champion.title}</p>
                  </div>
                </div>

                {/* Details */}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="hidden items-center gap-2 sm:flex">
                      <h3 className="font-display text-lg font-bold tracking-wide text-white">
                        {rec.champion.name}
                      </h3>
                      {rec.inPool && (
                        <span className="inline-flex items-center gap-1 rounded border border-amber-400/55 bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-200">
                          <Star className="h-2.5 w-2.5 fill-amber-300 text-amber-300" />
                          Mi Pool
                        </span>
                      )}
                      <span
                        className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ${TIER_STYLES[rec.champion.tier]}`}
                      >
                        Tier {rec.champion.tier}
                      </span>
                      <span className="rounded bg-slate-800/90 px-1.5 py-0.5 text-[10px] font-medium text-slate-300">
                        {rec.champion.damageType}
                      </span>
                    </div>

                    {/* Score & Winrate Metrics */}
                    <div className="flex items-center gap-2.5">
                      <div className="text-right">
                        <div className="text-[10px] font-medium text-slate-400 uppercase">
                          WR Match-up
                        </div>
                        <div className="tabular-nums text-sm font-bold text-emerald-400">
                          {rec.projectedWinRate.toFixed(1)}%
                        </div>
                      </div>
                      <div className="h-7 w-px bg-slate-800" />
                      <div className="rounded-lg border border-[#c8aa6e]/30 bg-[#0b111e] px-2.5 py-1 text-center">
                        <div className="text-[9px] font-semibold tracking-wider text-slate-400 uppercase">
                          Score
                        </div>
                        <div className="tabular-nums font-display text-base leading-none font-bold text-[#f0e6d2]">
                          {rec.score}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Reason Tags */}
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {rec.badges.map((badge) => (
                      <span
                        key={badge}
                        className="inline-flex items-center gap-1 rounded-md border border-[#0ac8b9]/25 bg-[#0ac8b9]/10 px-2 py-0.5 text-[11px] font-medium text-[#7cece2]"
                      >
                        <Sparkles className="h-3 w-3 text-[#0ac8b9]" />
                        {badge}
                      </span>
                    ))}
                  </div>

                  {/* Matchup Explanation */}
                  <p className="mt-2.5 text-xs leading-relaxed text-slate-300">
                    <span className="font-semibold text-[#f0e6d2]">
                      Por qué funciona:{' '}
                    </span>
                    {rec.summary}
                  </p>

                  {/* Footer CTA */}
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-2.5">
                    <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                      <Swords className="h-3.5 w-3.5 text-slate-500" />
                      <span>Dificultad: {rec.champion.difficulty}</span>
                      <span>•</span>
                      {keystoneMeta && (
                        <img
                          src={getRuneIconUrl(keystoneMeta.icon)}
                          alt={rec.champion.runes.keystone}
                          loading="lazy"
                          className="h-4 w-4 rounded-full bg-slate-950 object-contain"
                        />
                      )}
                      <span>{rec.champion.runes.keystone}</span>
                    </div>

                    <span
                      className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                        isSelected
                          ? 'bg-[#0ac8b9]/20 text-[#0ac8b9]'
                          : 'bg-slate-800/80 text-slate-300 group-hover:bg-[#0ac8b9]/15 group-hover:text-[#0ac8b9]'
                      }`}
                    >
                      {isSelected ? (
                        <>
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Seleccionado (viendo runas)
                        </>
                      ) : (
                        'Elegir y ver runas →'
                      )}
                    </span>
                  </div>
                </div>
              </div>
            </article>
          )
        })}
      </div>
    </section>
  )
}
