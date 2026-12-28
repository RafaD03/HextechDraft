import { Search, Star, Trash2, X } from 'lucide-react'
import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { ROLE_LABELS, ROLES, TIER_STYLES } from '../data/constants'
import type { Champion, ChampionPool, Role } from '../types/lol'
import { ChampionAvatar } from './ChampionAvatar'
import { RoleIcon } from './RoleIcon'

interface ChampionPoolModalProps {
  isOpen: boolean
  initialRole: Role
  pool: ChampionPool
  champions: Champion[]
  championsById: Record<string, Champion>
  onToggleChampion: (role: Role, championId: string) => void
  onClearRole: (role: Role) => void
  onClose: () => void
}

export function ChampionPoolModal({
  isOpen,
  initialRole,
  pool,
  champions,
  championsById,
  onToggleChampion,
  onClearRole,
  onClose,
}: ChampionPoolModalProps) {
  const [activeRole, setActiveRole] = useState<Role>(initialRole)
  const [query, setQuery] = useState('')
  const deferredQuery = useDeferredValue(query)
  const [showAllRoles, setShowAllRoles] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!isOpen) return
    const timer = setTimeout(() => inputRef.current?.focus(), 30)
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKey)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('keydown', handleKey)
    }
  }, [isOpen, onClose])

  const currentRolePool = useMemo(() => pool[activeRole] ?? [], [pool, activeRole])
  const currentPoolSet = useMemo(() => new Set(currentRolePool), [currentRolePool])

  const filtered = useMemo(() => {
    const q = deferredQuery.trim().toLowerCase()
    return champions
      .filter((champ) => {
        if (!showAllRoles && !champ.roles.includes(activeRole)) return false
        if (!q) return true
        return (
          champ.name.toLowerCase().includes(q) ||
          champ.title.toLowerCase().includes(q)
        )
      })
      .sort((a, b) => {
        const aIn = currentPoolSet.has(a.id) ? 1 : 0
        const bIn = currentPoolSet.has(b.id) ? 1 : 0
        if (aIn !== bIn) return bIn - aIn
        return b.winRate - a.winRate
      })
  }, [champions, activeRole, showAllRoles, deferredQuery, currentPoolSet])

  if (!isOpen) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="flex max-h-[86vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[#c8aa6e]/40 bg-[#0f1626] shadow-2xl shadow-black/80"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between border-b border-slate-800 bg-[#131c30] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-amber-400/40 bg-amber-500/15">
              <Star className="h-5 w-5 fill-amber-300 text-amber-300" />
            </div>
            <div>
              <h3 className="font-display text-xl font-bold tracking-wide text-[#f0e6d2]">
                Mi Champion Pool
              </h3>
              <p className="text-xs text-slate-400">
                Guarda tus campeones favoritos por línea para priorizarlos en el recomendador y protegerlos en los bans.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-white"
            aria-label="Cerrar Mi Champion Pool"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Role Tabs */}
        <div className="border-b border-slate-800 bg-[#0d1422] px-5 py-3">
          <div className="grid grid-cols-5 gap-1.5">
            {ROLES.map((r) => {
              const count = (pool[r.id] ?? []).length
              const active = activeRole === r.id
              return (
                <button
                  key={r.id}
                  onClick={() => setActiveRole(r.id)}
                  className={`flex items-center justify-center gap-1.5 rounded-xl border px-2 py-2 text-xs font-bold transition ${
                    active
                      ? 'border-[#0ac8b9] bg-[#0ac8b9]/15 text-[#0ac8b9]'
                      : 'border-slate-800 bg-[#11192a] text-slate-400 hover:border-slate-700 hover:text-slate-200'
                  }`}
                >
                  <RoleIcon role={r.id} className="h-3.5 w-3.5" />
                  <span>{r.label}</span>
                  {count > 0 && (
                    <span className="rounded-full bg-amber-500/20 px-1.5 py-0.2 text-[10px] font-bold text-amber-300">
                      {count}
                    </span>
                  )}
                </button>
              )
            })}
          </div>

          {/* Active Pool Chips for selected role */}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800/80 bg-[#11192a]/90 px-3 py-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-semibold text-slate-400">
                Tu pool de {ROLE_LABELS[activeRole]} ({currentRolePool.length}):
              </span>
              {currentRolePool.length === 0 ? (
                <span className="text-[11px] text-slate-500">
                  Haz clic en cualquier campeón abajo para añadirlo.
                </span>
              ) : (
                currentRolePool.map((id) => {
                  const champ = championsById[id]
                  if (!champ) return null
                  return (
                    <button
                      key={id}
                      onClick={() => onToggleChampion(activeRole, id)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/40 bg-amber-500/12 py-0.5 pr-2 pl-1 text-xs font-semibold text-amber-200 transition hover:border-rose-400/60 hover:bg-rose-500/15 hover:text-rose-200"
                      title={`Quitar a ${champ.name} de tu pool`}
                    >
                      <ChampionAvatar champion={champ} size="xs" />
                      <span>{champ.name}</span>
                      <X className="h-3 w-3 opacity-75" />
                    </button>
                  )
                })
              )}
            </div>

            {currentRolePool.length > 0 && (
              <button
                onClick={() => onClearRole(activeRole)}
                className="flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] text-slate-400 transition hover:bg-rose-500/15 hover:text-rose-300"
              >
                <Trash2 className="h-3 w-3" />
                Vaciar
              </button>
            )}
          </div>

          {/* Search & Off-meta toggle */}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={`Buscar campeón para ${ROLE_LABELS[activeRole]}...`}
                className="w-full rounded-xl border border-slate-700/80 bg-[#151f33] py-2 pr-8 pl-9 text-sm text-slate-100 placeholder-slate-500 outline-none focus:border-[#0ac8b9]/70"
              />
              {query && (
                <button
                  onClick={() => setQuery('')}
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 text-slate-400 hover:text-white"
                  aria-label="Limpiar búsqueda"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            <button
              onClick={() => setShowAllRoles((v) => !v)}
              className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                showAllRoles
                  ? 'border-[#c8aa6e]/60 bg-[#c8aa6e]/15 text-[#f0e6d2]'
                  : 'border-slate-800 bg-[#151f33] text-slate-400 hover:text-slate-200'
              }`}
            >
              {showAllRoles ? `Mostrando los ${champions.length}` : 'Incluir off-meta'}
            </button>
          </div>
        </div>

        {/* Grid */}
        <div className="flex-1 overflow-y-auto p-4">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {filtered.map((champ) => {
              const inPool = currentPoolSet.has(champ.id)
              return (
                <button
                  key={champ.id}
                  onClick={() => onToggleChampion(activeRole, champ.id)}
                  className={`flex items-center gap-2.5 rounded-xl border p-2.5 text-left transition ${
                    inPool
                      ? 'border-amber-400/65 bg-amber-500/12 shadow-sm shadow-amber-500/10'
                      : 'border-slate-800 bg-[#141d30] hover:border-slate-600 hover:bg-[#18243b]'
                  }`}
                >
                  <ChampionAvatar
                    champion={champ}
                    size="sm"
                    ringClassName={
                      inPool ? 'border-2 border-amber-400' : 'border border-slate-700'
                    }
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="truncate text-xs font-bold text-slate-100">
                        {champ.name}
                      </span>
                      <Star
                        className={`h-3.5 w-3.5 shrink-0 ${
                          inPool
                            ? 'fill-amber-300 text-amber-300'
                            : 'text-slate-600'
                        }`}
                      />
                    </div>
                    <div className="mt-0.5 flex items-center gap-1.5 text-[10px]">
                      <span
                        className={`rounded border px-1 py-0.2 font-bold ${TIER_STYLES[champ.tier]}`}
                      >
                        {champ.tier}
                      </span>
                      <span className="tabular-nums text-slate-400">
                        {champ.winRate.toFixed(1)}% WR
                      </span>
                    </div>
                  </div>
                </button>
              )
            })}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-slate-800 bg-[#131c30] px-5 py-3">
          <span className="text-[11px] text-slate-400">
            Se guarda automáticamente en este equipo (localStorage).
          </span>
          <button
            onClick={onClose}
            className="rounded-xl bg-[#0ac8b9] px-4 py-1.5 text-xs font-bold text-slate-950 transition hover:brightness-110"
          >
            Listo
          </button>
        </div>
      </div>
    </div>
  )
}
