import { Plus, RotateCcw, ShieldAlert, Sparkles, X } from 'lucide-react'
import { ROLES, SAMPLE_ENEMY_DRAFTS } from '../data/constants'
import type { Champion, EnemyDraft, Role } from '../types/lol'
import { ChampionAvatar } from './ChampionAvatar'
import { RoleIcon } from './RoleIcon'

interface EnemyDraftBarProps {
  userRole: Role
  onChangeUserRole: (role: Role) => void
  enemyDraft: EnemyDraft
  championsById: Record<string, Champion>
  inspectedEnemyId: string | null
  compactMode?: boolean
  onInspectEnemy: (championId: string) => void
  onOpenSlotPicker: (role: Role) => void
  onRemoveEnemy: (role: Role) => void
  onLoadSampleDraft: (index: number) => void
  onClearDraft: () => void
  sampleIndex: number
}

export function EnemyDraftBar({
  userRole,
  onChangeUserRole,
  enemyDraft,
  championsById,
  inspectedEnemyId,
  compactMode = false,
  onInspectEnemy,
  onOpenSlotPicker,
  onRemoveEnemy,
  onLoadSampleDraft,
  onClearDraft,
  sampleIndex,
}: EnemyDraftBarProps) {
  const pickedEnemies = Object.values(enemyDraft)
    .filter((id): id is string => Boolean(id))
    .map((id) => championsById[id])
    .filter(Boolean)

  const adCount = pickedEnemies.filter((c) => c.damageType === 'AD').length
  const apCount = pickedEnemies.filter((c) => c.damageType === 'AP').length
  const tankCount = pickedEnemies.filter((c) => c.tags.includes('tank')).length
  const dashCount = pickedEnemies.filter((c) => c.tags.includes('dash')).length

  return (
    <section
      className="rounded-xl border border-slate-800/90 bg-[#11192a]/90 p-2.5 shadow-lg shadow-black/25"
    >
      <div
        className={`flex flex-col gap-2 ${
          compactMode ? '' : 'xl:flex-row xl:items-center xl:gap-3'
        }`}
      >
        {/* Left: User Position Selector */}
        <div className="shrink-0">
          <div className="mb-1 flex items-center justify-between gap-2">
            <span className="text-[10px] font-bold tracking-wider text-[#c8aa6e] uppercase">
              1. Tu Posición
            </span>
          </div>
          <div className="grid grid-cols-5 gap-1">
            {ROLES.map((role) => {
              const active = userRole === role.id
              return (
                <button
                  key={role.id}
                  onClick={() => onChangeUserRole(role.id)}
                  title={role.label}
                  aria-label={`Elegir posición ${role.label}`}
                  aria-pressed={active}
                  className={`flex flex-col items-center justify-center gap-0.5 rounded-lg border px-2 py-1.5 text-[10px] font-semibold transition ${
                    active
                      ? 'border-[#0ac8b9] bg-[#0ac8b9]/15 text-[#0ac8b9] shadow-sm shadow-[#0ac8b9]/10'
                      : 'border-slate-800 bg-[#0b111e] text-slate-400 hover:border-slate-700 hover:text-slate-200'
                  }`}
                >
                  <RoleIcon role={role.id} className="h-3.5 w-3.5" />
                  <span className="leading-none tracking-wide">{role.shortLabel}</span>
                </button>
              )
            })}
          </div>
        </div>

        {/* Divider on desktop */}
        {!compactMode && <div className="hidden h-12 w-px shrink-0 bg-slate-800 xl:block" />}

        {/* Right: Enemy Team Draft Slots */}
        <div className="min-w-0 flex-1">
          <div className="mb-1 flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <div className="flex items-center gap-1.5">
                <ShieldAlert className="h-3 w-3 text-rose-400" />
                <span className="text-[10px] font-bold tracking-wider text-rose-400 uppercase">
                  2. Enemigos ({pickedEnemies.length}/5)
                </span>
              </div>

              {/* Inline Enemy Composition Profile */}
              {pickedEnemies.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-slate-400">
                  <span className="hidden text-slate-700 sm:inline">|</span>
                  <span className="inline-flex items-center gap-1">
                    <span className="h-1.5 w-1.5 rounded-full bg-orange-400" />
                    <strong className="tabular-nums text-orange-300">{adCount}</strong> AD
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="h-1.5 w-1.5 rounded-full bg-indigo-400" />
                    <strong className="tabular-nums text-indigo-300">{apCount}</strong> AP
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                    <strong className="tabular-nums text-emerald-300">{tankCount}</strong>{' '}
                    Tanq.
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="h-1.5 w-1.5 rounded-full bg-cyan-400" />
                    <strong className="tabular-nums text-cyan-300">{dashCount}</strong>{' '}
                    Dash
                  </span>
                  {adCount >= 3 && (
                    <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[9.5px] font-semibold text-amber-300">
                      ⚠ Muy AD
                    </span>
                  )}
                  {dashCount >= 3 && adCount < 3 && (
                    <span className="rounded bg-cyan-500/15 px-1.5 py-0.5 text-[9.5px] font-semibold text-cyan-300">
                      ⚡ Alta movilidad
                    </span>
                  )}
                </div>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              {import.meta.env.DEV && (
                <button
                  onClick={() =>
                    onLoadSampleDraft((sampleIndex + 1) % SAMPLE_ENEMY_DRAFTS.length)
                  }
                  className="flex items-center gap-1 rounded-md border border-[#c8aa6e]/35 bg-[#c8aa6e]/10 px-2 py-0.5 text-[10px] font-semibold text-[#f0e6d2] transition hover:border-[#c8aa6e]/70 hover:bg-[#c8aa6e]/20"
                  title="Cargar una composición enemiga realista de prueba"
                >
                  <Sparkles className="h-2.5 w-2.5 text-[#c8aa6e]" />
                  Ejemplo
                </button>
              )}
              {pickedEnemies.length > 0 && (
                <button
                  onClick={onClearDraft}
                  className="flex items-center gap-1 rounded-md border border-slate-700/80 bg-slate-800/60 px-2 py-0.5 text-[10px] font-medium text-slate-300 transition hover:border-rose-500/50 hover:text-rose-300"
                >
                  <RotateCcw className="h-2.5 w-2.5" />
                  Limpiar
                </button>
              )}
            </div>
          </div>

          <div
            className={`grid gap-1.5 ${
              compactMode ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-5'
            }`}
          >
            {ROLES.map((role) => {
              const enemyId = enemyDraft[role.id]
              const enemy = enemyId ? championsById[enemyId] ?? null : null
              const isInspected = enemy !== null && inspectedEnemyId === enemy.id
              const isLaneMatchup = role.id === userRole

              if (!enemy) {
                return (
                  <button
                    key={role.id}
                    onClick={() => onOpenSlotPicker(role.id)}
                    aria-label={`Añadir enemigo en ${role.label}`}
                    className={`group flex items-center gap-2 rounded-lg border border-dashed px-2 py-1.5 text-left transition ${
                      isLaneMatchup
                        ? 'border-amber-500/40 bg-amber-500/[0.04] hover:border-amber-400/70 hover:bg-amber-500/10'
                        : 'border-slate-700/80 bg-[#0b111e]/80 hover:border-rose-500/50 hover:bg-rose-500/[0.05]'
                    }`}
                  >
                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-slate-800 bg-slate-900/90 text-slate-500 transition group-hover:border-rose-500/40 group-hover:text-rose-400">
                      <Plus className="h-3.5 w-3.5" />
                    </div>
                    <div className="min-w-0 leading-tight">
                      <div className="flex items-center gap-1 text-[10.5px] font-bold text-slate-400">
                        <RoleIcon role={role.id} className="h-2.5 w-2.5" />
                        <span>{role.shortLabel}</span>
                      </div>
                      <p className="truncate text-[10px] text-slate-500">
                        {isLaneMatchup ? 'Rival línea' : 'Añadir'}
                      </p>
                    </div>
                  </button>
                )
              }

              return (
                <div
                  key={role.id}
                  onClick={() => onInspectEnemy(enemy.id)}
                  role="button"
                  tabIndex={0}
                  title={`Ver counters de ${enemy.name}`}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      onInspectEnemy(enemy.id)
                    }
                  }}
                  className={`group relative flex cursor-pointer items-center gap-2 rounded-lg border px-2 py-1.5 transition ${
                    isInspected
                      ? 'border-rose-400 bg-rose-500/15 shadow-sm shadow-rose-500/15 ring-1 ring-rose-400/50'
                      : isLaneMatchup
                        ? 'border-amber-500/50 bg-[#171e30] hover:border-rose-400/70'
                        : 'border-slate-700/80 bg-[#151e31] hover:border-rose-400/60 hover:bg-[#1a243a]'
                  }`}
                >
                  <ChampionAvatar
                    champion={enemy}
                    size="xs"
                    ringClassName={
                      isInspected
                        ? 'border border-rose-400'
                        : 'border border-rose-500/40'
                    }
                  />
                  <div className="min-w-0 flex-1 pr-3.5 leading-tight">
                    <div className="flex items-center gap-1">
                      <RoleIcon role={role.id} className="h-2.5 w-2.5 shrink-0 text-slate-400" />
                      <span className="truncate text-[11px] font-bold text-slate-100">
                        {enemy.name}
                      </span>
                    </div>
                    <div className="mt-0.5 flex items-center gap-1 text-[9.5px]">
                      <span
                        className={`rounded px-1 font-semibold ${
                          enemy.damageType === 'AD'
                            ? 'bg-orange-500/15 text-orange-300'
                            : enemy.damageType === 'AP'
                              ? 'bg-indigo-500/20 text-indigo-300'
                              : 'bg-emerald-500/15 text-emerald-300'
                        }`}
                      >
                        {enemy.damageType}
                      </span>
                      {isLaneMatchup && (
                        <span className="truncate font-semibold text-amber-300">
                          Rival
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Quick remove */}
                  <button
                    onClick={(e) => {
                      e.stopPropagation()
                      onRemoveEnemy(role.id)
                    }}
                    className="absolute top-1 right-1 rounded p-0.5 text-slate-500 opacity-70 transition hover:bg-rose-500/20 hover:text-rose-300 hover:opacity-100"
                    title={`Quitar a ${enemy.name}`}
                    aria-label={`Quitar a ${enemy.name}`}
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </section>
  )
}
