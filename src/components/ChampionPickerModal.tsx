import { Search, X } from 'lucide-react'
import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { RIOT_TAG_LABELS, ROLE_LABELS, ROLES, TIER_STYLES } from '../data/constants'
import type { Champion, Role } from '../types/lol'
import { ChampionAvatar } from './ChampionAvatar'
import { RoleIcon } from './RoleIcon'

interface ChampionPickerModalProps {
  isOpen: boolean
  title: string
  subtitle?: string
  champions: Champion[]
  defaultRole?: Role | 'all'
  disabledChampionIds?: string[]
  onSelect: (championId: string) => void
  onClose: () => void
}

export function ChampionPickerModal({
  isOpen,
  title,
  subtitle,
  champions,
  defaultRole = 'all',
  disabledChampionIds = [],
  onSelect,
  onClose,
}: ChampionPickerModalProps) {
  const [query, setQuery] = useState('')
  const deferredQuery = useDeferredValue(query)
  const [roleFilter, setRoleFilter] = useState<Role | 'all'>(defaultRole)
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

  const filtered = useMemo(() => {
    const q = deferredQuery.trim().toLowerCase()
    return champions
      .filter((champ) => {
        const matchesRole = roleFilter === 'all' || champ.roles.includes(roleFilter)
        if (!matchesRole) return false
        if (!q) return true
        return (
          champ.name.toLowerCase().includes(q) ||
          champ.title.toLowerCase().includes(q) ||
          champ.damageType.toLowerCase().includes(q) ||
          champ.riotTags.some(
            (t) =>
              t.toLowerCase().includes(q) ||
              (RIOT_TAG_LABELS[t]?.toLowerCase().includes(q) ?? false)
          )
        )
      })
      .sort((a, b) => {
        if (roleFilter !== 'all') {
          const aPrimary = a.primaryRole === roleFilter ? 1 : 0
          const bPrimary = b.primaryRole === roleFilter ? 1 : 0
          if (aPrimary !== bPrimary) return bPrimary - aPrimary
        }
        return b.winRate - a.winRate
      })
  }, [champions, deferredQuery, roleFilter])

  if (!isOpen) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="flex max-h-[85vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[#c8aa6e]/30 bg-[#0f1626] shadow-2xl shadow-black/80"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between border-b border-slate-800 bg-[#131c30] px-5 py-4">
          <div>
            <h3 className="font-display text-xl font-bold tracking-wide text-[#f0e6d2]">
              {title}
            </h3>
            {subtitle && <p className="mt-0.5 text-xs text-slate-400">{subtitle}</p>}
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-white"
            aria-label="Cerrar selector"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Search & Role Filters */}
        <div className="space-y-3 border-b border-slate-800/80 bg-[#0d1422] px-5 py-3.5">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`Buscar entre ${champions.length} campeones (ej. Akali, Ambessa, Jinx, Mago)...`}
              className="w-full rounded-xl border border-slate-700/80 bg-[#151f33] py-2.5 pr-9 pl-10 text-sm text-slate-100 placeholder-slate-500 outline-none transition focus:border-[#0ac8b9]/70 focus:ring-2 focus:ring-[#0ac8b9]/20"
            />
            {query && (
              <button
                onClick={() => setQuery('')}
                className="absolute top-1/2 right-3 -translate-y-1/2 text-slate-400 hover:text-white"
                aria-label="Limpiar búsqueda"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                onClick={() => setRoleFilter('all')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  roleFilter === 'all'
                    ? 'border border-[#c8aa6e]/50 bg-[#c8aa6e]/15 text-[#f0e6d2]'
                    : 'border border-slate-800 bg-slate-900/60 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                }`}
              >
                Todos ({champions.length})
              </button>
              {ROLES.map((r) => (
                <button
                  key={r.id}
                  onClick={() => setRoleFilter(r.id)}
                  className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    roleFilter === r.id
                      ? 'border border-[#0ac8b9]/50 bg-[#0ac8b9]/15 text-[#0ac8b9]'
                      : 'border border-slate-800 bg-slate-900/60 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                  }`}
                >
                  <RoleIcon role={r.id} className="h-3.5 w-3.5" />
                  {r.label}
                </button>
              ))}
            </div>
            <span className="tabular-nums text-[11px] text-slate-500">
              {filtered.length} resultados
            </span>
          </div>
        </div>

        {/* Champion Grid */}
        <div className="flex-1 overflow-y-auto p-4">
          {filtered.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-400">
              No se encontraron campeones para &ldquo;{query}&rdquo;.
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              {filtered.map((champ) => {
                const isDisabled = disabledChampionIds.includes(champ.id)
                return (
                  <button
                    key={champ.id}
                    disabled={isDisabled}
                    onClick={() => {
                      onSelect(champ.id)
                      onClose()
                    }}
                    className={`group flex items-center gap-3 rounded-xl border p-2.5 text-left transition ${
                      isDisabled
                        ? 'cursor-not-allowed border-slate-800/50 bg-slate-900/40 opacity-40'
                        : 'border-slate-800 bg-[#141d30] hover:border-[#0ac8b9]/60 hover:bg-[#19253d]'
                    }`}
                  >
                    <ChampionAvatar
                      champion={champ}
                      size="md"
                      ringClassName="border border-slate-700 group-hover:border-[#0ac8b9]/70"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="truncate text-sm font-semibold text-slate-100">
                          {champ.name}
                        </span>
                        <span
                          className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ${TIER_STYLES[champ.tier]}`}
                        >
                          {champ.tier}
                        </span>
                      </div>
                      <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-slate-400">
                        <span className="truncate">{ROLE_LABELS[champ.primaryRole]}</span>
                        <span>•</span>
                        <span className="tabular-nums text-emerald-400">
                          {champ.winRate.toFixed(1)}%
                        </span>
                      </div>
                    </div>
                  </button>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
