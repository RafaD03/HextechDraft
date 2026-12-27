import { AlertTriangle, Plus, Scale, Shield, Sparkles, Users, X } from 'lucide-react'
import { ROLES } from '../data/constants'
import type { Champion, Role, TeamCompAnalysis, TeamDraft } from '../types/lol'
import { ChampionAvatar } from './ChampionAvatar'
import { RoleIcon } from './RoleIcon'

interface TeamCompPanelProps {
  allyDraft: TeamDraft
  userRole: Role
  championsById: Record<string, Champion>
  analysis: TeamCompAnalysis
  compactMode?: boolean
  onOpenAllyPicker: (role: Role) => void
  onRemoveAlly: (role: Role) => void
  onFillSampleAllies: () => void
}

function MetricBar({
  label,
  allyValue,
  enemyValue,
}: {
  label: string
  allyValue: number
  enemyValue: number
}) {
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-[11px]">
        <span className="tabular-nums font-bold text-[#0ac8b9]">{allyValue}%</span>
        <span className="font-semibold text-slate-300">{label}</span>
        <span className="tabular-nums font-bold text-rose-400">{enemyValue}%</span>
      </div>
      <div className="grid grid-cols-2 gap-1.5">
        <div className="flex h-2 justify-end overflow-hidden rounded-full bg-slate-800/90">
          <div
            className="h-full rounded-full bg-gradient-to-l from-[#0ac8b9] to-cyan-600 transition-all"
            style={{ width: `${Math.max(4, allyValue)}%` }}
          />
        </div>
        <div className="flex h-2 justify-start overflow-hidden rounded-full bg-slate-800/90">
          <div
            className="h-full rounded-full bg-gradient-to-r from-rose-500 to-rose-700 transition-all"
            style={{ width: `${Math.max(4, enemyValue)}%` }}
          />
        </div>
      </div>
    </div>
  )
}

export function TeamCompPanel({
  allyDraft,
  userRole,
  championsById,
  analysis,
  compactMode = false,
  onOpenAllyPicker,
  onRemoveAlly,
  onFillSampleAllies,
}: TeamCompPanelProps) {
  const { allies, enemies, alerts } = analysis

  return (
    <section
      className={`rounded-2xl border border-slate-800/90 bg-[#11192a]/90 shadow-xl shadow-black/30 ${
        compactMode ? 'p-3.5' : 'p-5'
      }`}
    >
      <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Scale className="h-4 w-4 text-[#0ac8b9]" />
          <h2 className="font-display text-lg font-bold tracking-wide text-[#f0e6d2]">
            Análisis de Composición de Equipos
          </h2>
        </div>

        {import.meta.env.DEV && (
          <button
            onClick={onFillSampleAllies}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700/80 bg-[#0b111e] px-2.5 py-1 text-[11px] font-semibold text-slate-300 transition hover:border-[#0ac8b9]/50 hover:text-[#0ac8b9]"
            title="Rellenar aliados de ejemplo para comparar 5v5"
          >
            <Sparkles className="h-3 w-3 text-[#0ac8b9]" />
            Aliados de ejemplo
          </button>
        )}
      </div>

      {/* Ally Team Quick Selector Row */}
      <div className="mb-3.5 rounded-xl border border-slate-800/80 bg-[#0b111e]/80 p-2.5">
        <div className="mb-2 flex items-center justify-between text-[10px] font-bold tracking-wider text-[#0ac8b9] uppercase">
          <span className="flex items-center gap-1">
            <Users className="h-3 w-3" />
            Tu Equipo ({allies.count}/5)
          </span>
          <span className="font-normal text-slate-500 normal-case">
            Auto en LCU · Clic para editar
          </span>
        </div>
        <div
          className={`grid gap-1.5 ${
            compactMode ? 'grid-cols-3' : 'grid-cols-5'
          }`}
        >
          {ROLES.map((role) => {
            const champId = allyDraft[role.id]
            const champ = champId ? championsById[champId] : null
            const isMe = role.id === userRole

            if (!champ) {
              return (
                <button
                  key={role.id}
                  onClick={() => onOpenAllyPicker(role.id)}
                  className="flex items-center gap-1.5 rounded-lg border border-dashed border-slate-700/80 bg-[#11192a]/70 px-2 py-1.5 text-[11px] text-slate-400 transition hover:border-[#0ac8b9]/60 hover:text-[#0ac8b9]"
                >
                  <Plus className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{role.shortLabel}</span>
                </button>
              )
            }

            return (
              <div
                key={role.id}
                onClick={() => !isMe && onOpenAllyPicker(role.id)}
                className={`relative flex items-center gap-1.5 rounded-lg border px-1.5 py-1 ${
                  isMe
                    ? 'border-[#0ac8b9]/60 bg-[#0ac8b9]/12'
                    : 'cursor-pointer border-slate-700/80 bg-[#141d30] hover:border-[#0ac8b9]/50'
                }`}
              >
                <ChampionAvatar champion={champ} size="xs" />
                <div className="min-w-0 flex-1 pr-3">
                  <div className="truncate text-[11px] font-semibold text-slate-100">
                    {champ.name}
                  </div>
                  <div className="flex items-center gap-1 text-[9px] text-slate-400">
                    <RoleIcon role={role.id} className="h-2.5 w-2.5" />
                    <span>{isMe ? 'Tú' : role.shortLabel}</span>
                  </div>
                </div>
                {!isMe && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation()
                      onRemoveAlly(role.id)
                    }}
                    className="absolute top-1 right-1 text-slate-500 hover:text-rose-300"
                    aria-label={`Quitar aliado ${champ.name}`}
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>
            )
          })}
        </div>
      </div>

      {/* Comparative Bars */}
      <div
        className={`grid gap-3 ${
          compactMode ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-2'
        }`}
      >
        {/* AD vs AP Balance */}
        <div className="space-y-2.5 rounded-xl border border-slate-800/80 bg-[#0d1424]/90 p-3">
          <div className="text-[11px] font-bold tracking-wider text-slate-300 uppercase">
            Balance de Daño (AD vs AP)
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between text-[11px]">
              <span className="font-semibold text-[#0ac8b9]">Tu Equipo</span>
              <span className="tabular-nums text-slate-400">
                <strong className="text-orange-300">{allies.adPercent}% AD</strong> /{' '}
                <strong className="text-indigo-300">{allies.apPercent}% AP</strong>
              </span>
            </div>
            <div className="flex h-2.5 overflow-hidden rounded-full bg-slate-800">
              <div
                className="bg-gradient-to-r from-orange-500 to-amber-400 transition-all"
                style={{ width: `${allies.adPercent}%` }}
              />
              <div
                className="bg-gradient-to-r from-indigo-500 to-cyan-400 transition-all"
                style={{ width: `${allies.apPercent}%` }}
              />
            </div>
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between text-[11px]">
              <span className="font-semibold text-rose-400">Equipo Enemigo</span>
              <span className="tabular-nums text-slate-400">
                <strong className="text-orange-300">{enemies.adPercent}% AD</strong> /{' '}
                <strong className="text-indigo-300">{enemies.apPercent}% AP</strong>
              </span>
            </div>
            <div className="flex h-2.5 overflow-hidden rounded-full bg-slate-800">
              <div
                className="bg-gradient-to-r from-orange-500 to-amber-400 transition-all"
                style={{ width: `${enemies.adPercent}%` }}
              />
              <div
                className="bg-gradient-to-r from-indigo-500 to-cyan-400 transition-all"
                style={{ width: `${enemies.apPercent}%` }}
              />
            </div>
          </div>
        </div>

        {/* CC & Frontline Comparison */}
        <div className="flex flex-col justify-center space-y-3 rounded-xl border border-slate-800/80 bg-[#0d1424]/90 p-3">
          <div className="flex items-center justify-between text-[10px] font-bold tracking-wider uppercase">
            <span className="text-[#0ac8b9]">Aliados</span>
            <span className="flex items-center gap-1 text-slate-400">
              <Shield className="h-3 w-3" />
              Comparativa 5v5
            </span>
            <span className="text-rose-400">Enemigos</span>
          </div>
          <MetricBar
            label="Control de Masas (CC)"
            allyValue={allies.ccScore}
            enemyValue={enemies.ccScore}
          />
          <MetricBar
            label="Frontline / Tanqueo"
            allyValue={allies.frontlineScore}
            enemyValue={enemies.frontlineScore}
          />
        </div>
      </div>

      {/* Critical Pattern Badges */}
      {alerts.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {alerts.map((alert) => (
            <span
              key={alert.id}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${
                alert.severity === 'danger'
                  ? 'border-rose-500/45 bg-rose-500/15 text-rose-200'
                  : alert.severity === 'warning'
                    ? 'border-amber-500/45 bg-amber-500/15 text-amber-200'
                    : 'border-cyan-500/40 bg-cyan-500/12 text-cyan-200'
              }`}
            >
              <AlertTriangle className="h-3 w-3 shrink-0" />
              {alert.label}
            </span>
          ))}
        </div>
      )}
    </section>
  )
}
