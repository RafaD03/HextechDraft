import { Ban, ShieldAlert } from 'lucide-react'
import { ROLE_LABELS } from '../data/constants'
import type { BanSuggestion, Role } from '../types/lol'
import { ChampionAvatar } from './ChampionAvatar'

interface BanSuggestionsBarProps {
  userRole: Role
  bans: BanSuggestion[]
  hasPoolForRole: boolean
  compactMode?: boolean
  onInspectBan: (championId: string) => void
}

export function BanSuggestionsBar({
  userRole,
  bans,
  hasPoolForRole,
  compactMode = false,
  onInspectBan,
}: BanSuggestionsBarProps) {
  if (bans.length === 0) return null

  return (
    <section
      className={`rounded-2xl border border-rose-500/25 bg-[#121728]/92 shadow-lg shadow-black/25 ${
        compactMode ? 'p-3' : 'px-4 py-3.5'
      }`}
    >
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Ban className="h-4 w-4 text-rose-400" />
          <h2 className="font-display text-base font-bold tracking-wide text-[#f0e6d2]">
            Top 3 Bans Sugeridos · {ROLE_LABELS[userRole]}
          </h2>
        </div>
        <span className="text-[11px] text-slate-400">
          {hasPoolForRole
            ? 'Calculados para proteger tu Champion Pool y el meta actual'
            : 'Basados en mayor presión/banrate del parche (añade tu Pool para bans a medida)'}
        </span>
      </div>

      <div
        className={`grid gap-2.5 ${
          compactMode ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-3'
        }`}
      >
        {bans.map((ban, idx) => (
          <button
            key={ban.champion.id}
            onClick={() => onInspectBan(ban.champion.id)}
            className="group flex items-center gap-3 rounded-xl border border-rose-500/20 bg-[#171d31]/90 p-2.5 text-left transition hover:border-rose-400/55 hover:bg-rose-500/10"
            title={`Ver counters de ${ban.champion.name}`}
          >
            <div className="relative shrink-0">
              <ChampionAvatar
                champion={ban.champion}
                size="sm"
                ringClassName="border border-rose-500/50"
              />
              <span className="absolute -top-1.5 -left-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-rose-500 font-display text-[10px] font-bold text-white shadow">
                {idx + 1}
              </span>
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span className="truncate font-display text-sm font-bold text-white">
                  {ban.champion.name}
                </span>
                {ban.protectsPool && (
                  <span className="inline-flex shrink-0 items-center gap-0.5 rounded bg-amber-500/15 px-1.5 py-0.2 text-[9px] font-bold text-amber-300">
                    <ShieldAlert className="h-2.5 w-2.5" />
                    Pool
                  </span>
                )}
                <span className="ml-auto tabular-nums text-[10px] font-semibold text-rose-300">
                  {ban.champion.banRate.toFixed(1)}% BR
                </span>
              </div>
              <p className="mt-0.5 truncate text-[11px] text-slate-400 group-hover:text-slate-300">
                {ban.reason}
              </p>
            </div>
          </button>
        ))}
      </div>
    </section>
  )
}
