import { ArrowDown, ArrowUp, ArrowUpDown, Search, Sparkles, TrendingUp } from 'lucide-react'
import { useDeferredValue, useMemo, useState } from 'react'
import { RIOT_TAG_LABELS, ROLE_LABELS, ROLES, TIER_STYLES } from '../data/constants'
import type { Champion, Role, Tier } from '../types/lol'
import { ChampionAvatar } from './ChampionAvatar'
import { RoleIcon } from './RoleIcon'

interface TierListViewProps {
  champions: Champion[]
  championsById: Record<string, Champion>
  patchVersion: string
  onOpenInDraft: (championId: string, role: Role) => void
}

type SortKey = 'winRate' | 'pickRate' | 'banRate' | 'tier' | 'name'

const TIER_ORDER: Record<Tier, number> = {
  'S+': 4,
  S: 3,
  A: 2,
  B: 1,
}

export function TierListView({
  champions,
  championsById,
  patchVersion,
  onOpenInDraft,
}: TierListViewProps) {
  const [roleFilter, setRoleFilter] = useState<Role | 'all'>('all')
  const [tierFilter, setTierFilter] = useState<Tier | 'all'>('all')
  const [query, setQuery] = useState('')
  const deferredQuery = useDeferredValue(query)
  const [sortKey, setSortKey] = useState<SortKey>('winRate')
  const [sortDir, setSortDir] = useState<'desc' | 'asc'>('desc')

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === 'desc' ? 'asc' : 'desc'))
    } else {
      setSortKey(key)
      setSortDir(key === 'name' ? 'asc' : 'desc')
    }
  }

  const rows = useMemo(() => {
    const q = deferredQuery.trim().toLowerCase()
    return champions
      .filter((c) => {
        const matchesRole = roleFilter === 'all' || c.roles.includes(roleFilter)
        if (!matchesRole) return false
        const matchesTier = tierFilter === 'all' || c.tier === tierFilter
        if (!matchesTier) return false
        if (!q) return true
        return (
          c.name.toLowerCase().includes(q) ||
          c.title.toLowerCase().includes(q) ||
          c.riotTags.some(
            (t) =>
              t.toLowerCase().includes(q) ||
              (RIOT_TAG_LABELS[t]?.toLowerCase().includes(q) ?? false)
          )
        )
      })
      .sort((a, b) => {
        let cmp = 0
        switch (sortKey) {
          case 'winRate':
            cmp = a.winRate - b.winRate
            break
          case 'pickRate':
            cmp = a.pickRate - b.pickRate
            break
          case 'banRate':
            cmp = a.banRate - b.banRate
            break
          case 'tier':
            cmp = TIER_ORDER[a.tier] - TIER_ORDER[b.tier]
            break
          case 'name':
            cmp = a.name.localeCompare(b.name, 'es')
            break
        }
        return sortDir === 'desc' ? -cmp : cmp
      })
  }, [champions, roleFilter, tierFilter, deferredQuery, sortKey, sortDir])

  const renderSortIcon = (key: SortKey) => {
    if (sortKey !== key) return <ArrowUpDown className="h-3.5 w-3.5 opacity-40" />
    return sortDir === 'desc' ? (
      <ArrowDown className="h-3.5 w-3.5 text-[#0ac8b9]" />
    ) : (
      <ArrowUp className="h-3.5 w-3.5 text-[#0ac8b9]" />
    )
  }

  return (
    <section className="space-y-4">
      {/* Filter Header */}
      <div className="rounded-2xl border border-slate-800/90 bg-[#11192a]/90 p-5 shadow-xl shadow-black/30">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-[#c8aa6e]" />
              <h2 className="font-display text-2xl font-bold tracking-wide text-[#f0e6d2]">
                Tier List & Winrates · Parche {patchVersion}
              </h2>
            </div>
            <p className="mt-0.5 text-xs text-slate-400">
              Catálogo completo de Riot Data Dragon ({rows.length} de {champions.length}{' '}
              campeones mostrados). Filtra por posición o busca cualquier campeón para cargar sus runas.
            </p>
          </div>

          <div className="relative w-full lg:w-72">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar campeón o clase..."
              className="w-full rounded-xl border border-slate-700/80 bg-[#0b111e] py-2 pr-3 pl-9 text-sm text-slate-100 placeholder-slate-500 outline-none focus:border-[#0ac8b9]/70"
            />
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-800/80 pt-4">
          {/* Position Filters */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              onClick={() => setRoleFilter('all')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                roleFilter === 'all'
                  ? 'border border-[#c8aa6e]/60 bg-[#c8aa6e]/15 text-[#f0e6d2]'
                  : 'border border-slate-800 bg-[#0b111e] text-slate-400 hover:border-slate-700 hover:text-slate-200'
              }`}
            >
              Todas las posiciones
            </button>
            {ROLES.map((r) => (
              <button
                key={r.id}
                onClick={() => setRoleFilter(r.id)}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  roleFilter === r.id
                    ? 'border border-[#0ac8b9]/60 bg-[#0ac8b9]/15 text-[#0ac8b9]'
                    : 'border border-slate-800 bg-[#0b111e] text-slate-400 hover:border-slate-700 hover:text-slate-200'
                }`}
              >
                <RoleIcon role={r.id} className="h-3.5 w-3.5" />
                {r.label}
              </button>
            ))}
          </div>

          {/* Tier Filter Pills */}
          <div className="flex items-center gap-1.5">
            <span className="mr-1 text-[11px] font-semibold text-slate-500 uppercase">
              Tier:
            </span>
            {(['all', 'S+', 'S', 'A', 'B'] as const).map((tier) => (
              <button
                key={tier}
                onClick={() => setTierFilter(tier)}
                className={`rounded-md border px-2.5 py-1 text-xs font-bold transition ${
                  tierFilter === tier
                    ? 'border-[#0ac8b9]/60 bg-[#0ac8b9]/15 text-[#0ac8b9]'
                    : 'border-slate-800 bg-[#0b111e] text-slate-400 hover:text-slate-200'
                }`}
              >
                {tier === 'all' ? 'Todos' : tier}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-800/90 bg-[#11192a]/90 shadow-xl shadow-black/30">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[740px] border-collapse text-left">
            <thead>
              <tr className="border-b border-slate-800 bg-[#0d1424] text-[11px] font-bold tracking-wider text-slate-400 uppercase">
                <th className="w-10 px-3 py-3.5 text-center">#</th>
                <th className="px-3 py-3.5">
                  <button
                    onClick={() => handleSort('name')}
                    className="inline-flex items-center gap-1.5 hover:text-white"
                  >
                    Campeón {renderSortIcon('name')}
                  </button>
                </th>
                <th className="px-3 py-3.5">Posición</th>
                <th className="px-3 py-3.5">
                  <button
                    onClick={() => handleSort('tier')}
                    className="inline-flex items-center gap-1.5 hover:text-white"
                  >
                    Tier {renderSortIcon('tier')}
                  </button>
                </th>
                <th className="px-3 py-3.5">
                  <button
                    onClick={() => handleSort('winRate')}
                    className="inline-flex items-center gap-1.5 hover:text-white"
                  >
                    Winrate {renderSortIcon('winRate')}
                  </button>
                </th>
                <th className="px-3 py-3.5">
                  <button
                    onClick={() => handleSort('pickRate')}
                    className="inline-flex items-center gap-1.5 hover:text-white"
                  >
                    Pickrate {renderSortIcon('pickRate')}
                  </button>
                </th>
                <th className="px-3 py-3.5">
                  <button
                    onClick={() => handleSort('banRate')}
                    className="inline-flex items-center gap-1.5 hover:text-white"
                  >
                    Banrate {renderSortIcon('banRate')}
                  </button>
                </th>
                <th className="px-3 py-3.5">Peores Counters</th>
                <th className="px-3 py-3.5 text-right">Acción</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70 text-sm">
              {rows.map((champ, idx) => {
                const wrBarWidth = Math.min(100, Math.max(12, (champ.winRate - 48) * 16))
                const wrColor =
                  champ.winRate >= 52.5
                    ? 'text-emerald-400'
                    : champ.winRate >= 51.3
                      ? 'text-cyan-300'
                      : champ.winRate >= 50.0
                        ? 'text-slate-200'
                        : 'text-amber-300/90'

                return (
                  <tr
                    key={champ.id}
                    className="transition hover:bg-[#172238]/75"
                  >
                    <td className="tabular-nums px-3 py-3 text-center text-xs font-bold text-slate-500">
                      {idx + 1}
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex items-center gap-2.5">
                        <ChampionAvatar champion={champ} size="sm" />
                        <div>
                          <div className="font-semibold text-slate-100">{champ.name}</div>
                          <div className="text-[11px] text-slate-500">
                            {champ.riotTags
                              .map((t) => RIOT_TAG_LABELS[t] ?? t)
                              .join(' / ')}{' '}
                            · {champ.runes.keystone}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex flex-wrap items-center gap-1">
                        {champ.roles.map((r) => (
                          <span
                            key={r}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-800 bg-[#0b111e] px-1.5 py-0.5 text-[11px] font-medium text-slate-300"
                          >
                            <RoleIcon role={r} className="h-3 w-3 text-[#0ac8b9]" />
                            {ROLE_LABELS[r]}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      <span
                        className={`inline-block rounded-md border px-2 py-0.5 text-xs font-bold ${TIER_STYLES[champ.tier]}`}
                      >
                        {champ.tier}
                      </span>
                    </td>
                    <td className="px-3 py-3">
                      <div className="w-24">
                        <div className={`tabular-nums text-sm font-bold ${wrColor}`}>
                          {champ.winRate.toFixed(1)}%
                        </div>
                        <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                          <div
                            className={`h-full rounded-full ${
                              champ.winRate >= 52.5
                                ? 'bg-emerald-400'
                                : champ.winRate >= 51.3
                                  ? 'bg-cyan-400'
                                  : champ.winRate >= 50.0
                                    ? 'bg-slate-400'
                                    : 'bg-amber-400/80'
                            }`}
                            style={{ width: `${wrBarWidth}%` }}
                          />
                        </div>
                      </div>
                    </td>
                    <td className="tabular-nums px-3 py-3 text-xs font-medium text-slate-300">
                      {champ.pickRate.toFixed(1)}%
                    </td>
                    <td className="tabular-nums px-3 py-3 text-xs font-medium text-rose-300/90">
                      {champ.banRate.toFixed(1)}%
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex items-center gap-1.5">
                        {champ.counters.map((cnt) => {
                          const cObj = championsById[cnt.championId]
                          if (!cObj) return null
                          return (
                            <div
                              key={cnt.championId}
                              title={`${cObj.name} (${cnt.winRate.toFixed(1)}% WR vs ${champ.name})`}
                            >
                              <ChampionAvatar
                                champion={cObj}
                                size="xs"
                                ringClassName="border border-rose-500/40"
                              />
                            </div>
                          )
                        })}
                      </div>
                    </td>
                    <td className="px-3 py-3 text-right whitespace-nowrap">
                      <button
                        onClick={() =>
                          onOpenInDraft(
                            champ.id,
                            roleFilter === 'all' ? champ.primaryRole : roleFilter
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-[#0ac8b9]/35 bg-[#0ac8b9]/10 px-2.5 py-1.5 text-xs font-semibold text-[#0ac8b9] transition hover:bg-[#0ac8b9]/20"
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        Ver runas
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>

          {rows.length === 0 && (
            <div className="py-12 text-center text-sm text-slate-400">
              No hay campeones que coincidan con los filtros seleccionados.
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
