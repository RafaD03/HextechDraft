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
      className="rounded-xl border border-rose-500/25 bg-[#121728]/92 px-3 py-2 shadow-md shadow-black/20"
      aria-label={`Top 3 Bans sugeridos para ${ROLE_LABELS[userRole]}`}
    >
      <div
        className={`flex gap-2 ${
          compactMode
            ? 'flex-col'
            : 'flex-col lg:flex-row lg:items-center lg:gap-3'
        }`}
      >
        <div
          className="flex shrink-0 items-center gap-1.5"
          title={
            hasPoolForRole
              ? 'Calculados para proteger tu Champion Pool y el meta actual'
              : 'Basados en mayor presión/banrate del parche (añade tu Pool para bans a medida)'
          }
        >
          <Ban className="h-3.5 w-3.5 text-rose-400" />
          <h2 className="whitespace-nowrap font-display text-sm font-bold tracking-wide text-[#f0e6d2]">
            Bans · {ROLE_LABELS[userRole]}
          </h2>
          {hasPoolForRole && (
            <span className="hidden rounded bg-amber-500/15 px-1.5 py-0.5 text-[9px] font-bold text-amber-300 xl:inline">
              Pool
            </span>
          )}
        </div>

        <div
          className={`grid flex-1 gap-1.5 ${
            compactMode ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-3'
          }`}
        >
          {bans.map((ban, idx) => (
            <button
              key={ban.champion.id}
              onClick={() => onInspectBan(ban.champion.id)}
              className="group flex min-w-0 items-center gap-2 rounded-lg border border-rose-500/20 bg-[#171d31]/90 px-2 py-1 text-left transition hover:border-rose-400/55 hover:bg-rose-500/10"
              title={`${ban.champion.name} — ${ban.reason}`}
            >
              <div className="relative shrink-0">
                <ChampionAvatar
                  champion={ban.champion}
                  size="xs"
                  ringClassName="border border-rose-500/50"
                />
                <span className="absolute -top-1 -left-1 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-rose-500 font-display text-[9px] font-bold leading-none text-white shadow">
                  {idx + 1}
                </span>
              </div>

              <div className="min-w-0 flex-1 leading-tight">
                <div className="flex items-center gap-1">
                  <span className="truncate font-display text-xs font-bold text-white">
                    {ban.champion.name}
                  </span>
                  {ban.protectsPool && (
                    <span className="inline-flex shrink-0 items-center gap-0.5 rounded bg-amber-500/15 px-1 py-0.2 text-[8.5px] font-bold text-amber-300">
                      <ShieldAlert className="h-2 w-2" />
                      Pool
                    </span>
                  )}
                  <span className="ml-auto shrink-0 tabular-nums text-[9.5px] font-semibold text-rose-300">
                    {ban.champion.banRate.toFixed(1)}% BR
                  </span>
                </div>
                <p className="truncate text-[9.5px] text-slate-400 group-hover:text-slate-300">
                  {ban.reason}
                </p>
              </div>
            </button>
          ))}
        </div>
      </div>
    </section>
  )
}
