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
    <section className="flex flex-col rounded-xl border border-slate-800/90 bg-[#11192a]/90 p-3 shadow-lg shadow-black/25">
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <Trophy className="h-3.5 w-3.5 shrink-0 text-[#c8aa6e]" />
          <h2 className="truncate font-display text-base font-bold tracking-wide text-[#f0e6d2]">
            Top 3 Picks · {ROLE_LABELS[userRole]}
          </h2>
          {pickedEnemyCount > 0 && (
            <span className="hidden rounded bg-slate-800/80 px-1.5 py-0.5 text-[10px] font-medium text-slate-400 sm:inline">
              vs {pickedEnemyCount}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          {poolCountForRole > 0 ? (
            <button
              onClick={onTogglePrioritizePool}
              aria-pressed={prioritizePool}
              className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[10.5px] font-bold transition ${
                prioritizePool
                  ? 'border-amber-400/60 bg-amber-500/15 text-amber-200'
                  : 'border-slate-700 bg-[#0b111e] text-slate-400 hover:text-slate-200'
              }`}
              title="Priorizar los campeones de tu Champion Pool en las sugerencias"
            >
              <Star
                className={`h-3 w-3 ${
                  prioritizePool ? 'fill-amber-300 text-amber-300' : 'text-slate-500'
                }`}
              />
              <span>Mi Pool ({poolCountForRole})</span>
            </button>
          ) : (
            <button
              onClick={onOpenPoolModal}
              className="inline-flex items-center gap-1 rounded-md border border-dashed border-amber-400/40 bg-amber-500/[0.06] px-2 py-1 text-[10.5px] font-semibold text-amber-200 transition hover:bg-amber-500/15"
            >
              <Star className="h-3 w-3 text-amber-300" />
              <span>Configurar Pool</span>
            </button>
          )}
          {!compactMode && (
            <div className="hidden items-center gap-1 rounded-md border border-slate-800 bg-[#0b111e] px-2 py-1 text-[10.5px] font-semibold text-slate-300 sm:flex">
              <RoleIcon role={userRole} className="h-3 w-3 text-[#0ac8b9]" />
              <span>{ROLE_LABELS[userRole]}</span>
            </div>
          )}
        </div>
      </div>

      <div className="space-y-2">
        {recommendations.map((rec, index) => {
          const isSelected = selectedChampionId === rec.champion.id
          const isTopPick = index === 0
          const keystoneMeta = runesById[rec.champion.runes.keystoneId]

          return (
            <article
              key={rec.champion.id}
              onClick={() => onSelectChampion(rec.champion.id)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  onSelectChampion(rec.champion.id)
                }
              }}
              className={`group relative cursor-pointer rounded-lg border p-2.5 transition-all ${
                isSelected
                  ? 'border-[#0ac8b9] bg-gradient-to-r from-[#0ac8b9]/12 via-[#152238] to-[#131d31] shadow-md shadow-[#0ac8b9]/10'
                  : isTopPick
                    ? 'border-[#c8aa6e]/40 bg-[#151f33] hover:border-[#c8aa6e]/80 hover:bg-[#19253d]'
                    : 'border-slate-800 bg-[#141d2f] hover:border-slate-600 hover:bg-[#182339]'
              }`}
            >
              <div className="flex items-start gap-2.5">
                {/* Champion Portrait & Rank */}
                <div className="relative shrink-0">
                  <ChampionAvatar
                    champion={rec.champion}
                    size="sm"
                    ringClassName={
                      isSelected
                        ? 'border-2 border-[#0ac8b9]'
                        : isTopPick
                          ? 'border-2 border-[#c8aa6e]/80'
                          : 'border border-slate-700'
                    }
                  />
                  <span
                    className={`absolute -top-1.5 -left-1.5 flex h-4 min-w-4 items-center justify-center rounded border px-1 font-display text-[9px] font-bold leading-none shadow ${RANK_BADGE_STYLES[index]}`}
                  >
                    #{index + 1}
                  </span>
                </div>

                {/* Details */}
                <div className="min-w-0 flex-1">
                  {/* Line 1: Name + Tags + WR + Score */}
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                      <h3 className="truncate font-display text-sm font-bold tracking-wide text-white">
                        {rec.champion.name}
                      </h3>
                      {rec.inPool && (
                        <span
                          className="inline-flex items-center gap-0.5 rounded border border-amber-400/55 bg-amber-500/15 px-1 py-0.2 text-[9px] font-bold text-amber-200"
                          title="En tu Champion Pool"
                        >
                          <Star className="h-2.5 w-2.5 fill-amber-300 text-amber-300" />
                          Pool
                        </span>
                      )}
                      <span
                        className={`rounded border px-1 py-0.2 text-[9px] font-bold ${TIER_STYLES[rec.champion.tier]}`}
                      >
                        {rec.champion.tier}
                      </span>
                      <span className="rounded bg-slate-800/90 px-1 py-0.2 text-[9px] font-medium text-slate-300">
                        {rec.champion.damageType}
                      </span>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <span className="tabular-nums text-xs font-bold text-emerald-400">
                        {rec.projectedWinRate.toFixed(1)}%
                      </span>
                      <span className="rounded border border-[#c8aa6e]/30 bg-[#0b111e] px-1.5 py-0.5 tabular-nums font-display text-[11px] leading-none font-bold text-[#f0e6d2]">
                        {rec.score}
                      </span>
                    </div>
                  </div>

                  {/* Line 2: Top 2 Reason Badges + Concise Summary */}
                  <div className="mt-1 flex flex-wrap items-center gap-1">
                    {rec.badges.slice(0, 2).map((badge) => (
                      <span
                        key={badge}
                        className="inline-flex items-center gap-0.5 rounded border border-[#0ac8b9]/25 bg-[#0ac8b9]/10 px-1.5 py-0.2 text-[9.5px] font-medium text-[#7cece2]"
                      >
                        <Sparkles className="h-2.5 w-2.5 text-[#0ac8b9]" />
                        {badge}
                      </span>
                    ))}
                  </div>

                  <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-slate-300">
                    {rec.summary}
                  </p>

                  {/* Line 3: Compact Keystone Footer */}
                  <div className="mt-1.5 flex items-center justify-between gap-2 border-t border-slate-800/70 pt-1">
                    <div className="flex min-w-0 items-center gap-1 text-[10px] text-slate-400">
                      <Swords className="h-3 w-3 shrink-0 text-slate-500" />
                      <span className="shrink-0">Dif: {rec.champion.difficulty}</span>
                      <span className="text-slate-600">•</span>
                      {keystoneMeta && (
                        <img
                          src={getRuneIconUrl(keystoneMeta.icon)}
                          alt={rec.champion.runes.keystone}
                          loading="lazy"
                          className="h-3.5 w-3.5 shrink-0 rounded-full bg-slate-950 object-contain"
                        />
                      )}
                      <span className="truncate">{rec.champion.runes.keystone}</span>
                    </div>

                    <span
                      className={`inline-flex shrink-0 items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold transition ${
                        isSelected
                          ? 'bg-[#0ac8b9]/20 text-[#0ac8b9]'
                          : 'bg-slate-800/80 text-slate-300 group-hover:bg-[#0ac8b9]/15 group-hover:text-[#0ac8b9]'
                      }`}
                    >
                      {isSelected ? (
                        <>
                          <CheckCircle2 className="h-3 w-3" />
                          Activo
                        </>
                      ) : (
                        'Ver runas →'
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
