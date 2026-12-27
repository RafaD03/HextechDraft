import {
  ArrowRight,
  Compass,
  Flame,
  Lightbulb,
  ShieldCheck,
  Sparkles,
  Swords,
} from 'lucide-react'
import { ROLE_LABELS } from '../data/constants'
import type {
  Champion,
  ChampionLiveMeta,
  LaneStrategy,
  PhaseEdge,
  Role,
  SkillGuide,
} from '../types/lol'
import { buildSkillGuide } from '../utils/matchupGuide'
import { ChampionAvatar } from './ChampionAvatar'

interface LaneStrategyCardProps {
  myChampion: Champion
  laneOpponent: Champion | null
  userRole: Role
  strategy: LaneStrategy | null
  liveMeta?: ChampionLiveMeta | null
  compactMode?: boolean
}

const VERDICT_STYLES: Record<LaneStrategy['verdict'], string> = {
  Favorable: 'border-emerald-400/50 bg-emerald-500/15 text-emerald-300',
  Equilibrado: 'border-cyan-400/50 bg-cyan-500/15 text-cyan-200',
  Exigente: 'border-amber-400/50 bg-amber-500/15 text-amber-200',
}

const PHASE_STYLES: Record<PhaseEdge, string> = {
  Ventaja: 'border-emerald-500/35 bg-emerald-500/12 text-emerald-300',
  Igualado: 'border-slate-700 bg-slate-800/70 text-slate-300',
  Desventaja: 'border-rose-500/35 bg-rose-500/12 text-rose-300',
}

const SKILL_KEY_STYLES: Record<'R' | 'Q' | 'W' | 'E', string> = {
  R: 'border-amber-400/70 bg-amber-500/20 text-amber-200',
  Q: 'border-cyan-400/60 bg-cyan-500/15 text-cyan-200',
  W: 'border-emerald-400/60 bg-emerald-500/15 text-emerald-200',
  E: 'border-indigo-400/60 bg-indigo-500/15 text-indigo-200',
}

function SkillGuideSection({
  guide,
  compactMode,
}: {
  guide: SkillGuide
  compactMode?: boolean
}) {
  return (
    <div
      className={`rounded-xl border border-slate-800/90 bg-[#0b111e]/90 ${
        compactMode ? 'p-3' : 'p-3.5'
      }`}
    >
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Sparkles className="h-3.5 w-3.5 text-[#0ac8b9]" />
          <span className="text-[11px] font-bold tracking-wider text-[#f0e6d2] uppercase">
            Guía de Habilidades
          </span>
        </div>
        <span className="rounded-md border border-[#0ac8b9]/30 bg-[#0ac8b9]/10 px-2 py-0.5 text-[10px] font-semibold text-[#7cece2]">
          {guide.adaptationTag}
        </span>
      </div>

      <div
        className={`grid gap-3 ${
          compactMode ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-2'
        }`}
      >
        {/* First 3 levels */}
        <div className="rounded-lg border border-slate-800/80 bg-[#11192a]/85 px-3 py-2.5">
          <div className="mb-2 text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
            Primeros 3 niveles
          </div>
          <div className="flex items-center gap-1.5">
            {guide.firstThreeLevels.map((skill, idx) => (
              <div key={`${skill}-${idx}`} className="flex items-center gap-1.5">
                <div className="flex items-center gap-1.5 rounded-lg border border-slate-800 bg-[#0b111e] px-2 py-1">
                  <span className="text-[10px] font-medium text-slate-400">
                    Nvl {idx + 1}
                  </span>
                  <span
                    className={`flex h-6 w-6 items-center justify-center rounded-md border font-display text-sm font-bold ${SKILL_KEY_STYLES[skill]}`}
                  >
                    {skill}
                  </span>
                </div>
                {idx < 2 && <ArrowRight className="h-3.5 w-3.5 shrink-0 text-slate-600" />}
              </div>
            ))}
          </div>
        </div>

        {/* Max order */}
        <div className="rounded-lg border border-slate-800/80 bg-[#11192a]/85 px-3 py-2.5">
          <div className="mb-2 text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
            Orden de maxeo principal
          </div>
          <div className="flex items-center gap-1.5">
            {guide.maxOrder.map((skill, idx) => (
              <div key={`${skill}-${idx}`} className="flex items-center gap-1.5">
                <span
                  className={`flex h-7 w-7 items-center justify-center rounded-lg border font-display text-sm font-bold ${SKILL_KEY_STYLES[skill]}`}
                >
                  {skill}
                </span>
                {idx < guide.maxOrder.length - 1 && (
                  <span className="text-xs font-bold text-slate-500">&gt;</span>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      <p className="mt-2.5 text-xs leading-relaxed text-slate-300">
        <span className="font-semibold text-[#c8aa6e]">Por qué: </span>
        {guide.reason}
      </p>
    </div>
  )
}

export function LaneStrategyCard({
  myChampion,
  laneOpponent,
  userRole,
  strategy,
  liveMeta = null,
  compactMode = false,
}: LaneStrategyCardProps) {
  // When no direct lane opponent is selected yet, show the base skill guide + prompt
  if (!laneOpponent || !strategy) {
    const baseGuide = buildSkillGuide(myChampion, null, liveMeta)
    return (
      <section
        className={`rounded-2xl border border-slate-800/90 bg-[#11192a]/90 shadow-xl shadow-black/30 ${
          compactMode ? 'p-3.5' : 'p-5'
        }`}
      >
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Compass className="h-4 w-4 text-[#c8aa6e]" />
            <h2 className="font-display text-lg font-bold tracking-wide text-[#f0e6d2]">
              Plan de Línea y Habilidades · {myChampion.name}
            </h2>
          </div>
          <span className="text-[11px] text-slate-400">
            Añade un rival en {ROLE_LABELS[userRole]} para adaptar el plan de línea
          </span>
        </div>
        <SkillGuideSection guide={baseGuide} compactMode={compactMode} />
      </section>
    )
  }

  return (
    <section
      className={`rounded-2xl border border-[#c8aa6e]/35 bg-gradient-to-br from-[#141f35] via-[#11192a] to-[#101829] shadow-xl shadow-black/35 ${
        compactMode ? 'p-3.5' : 'p-5'
      }`}
    >
      {/* Header: My Champion vs Lane Opponent */}
      <div className="mb-3.5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/90 pb-3.5">
        <div className="flex items-center gap-2.5">
          <ChampionAvatar
            champion={myChampion}
            size={compactMode ? 'sm' : 'md'}
            ringClassName="border-2 border-[#0ac8b9]"
          />
          <div className="flex h-7 w-7 items-center justify-center rounded-full border border-slate-700 bg-[#0b111e] font-display text-[11px] font-bold text-[#c8aa6e]">
            VS
          </div>
          <ChampionAvatar
            champion={laneOpponent}
            size={compactMode ? 'sm' : 'md'}
            ringClassName="border-2 border-rose-400/80"
          />
          <div className="min-w-0 pl-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] font-bold tracking-wider text-[#0ac8b9] uppercase">
                Estrategia de Línea · {ROLE_LABELS[userRole]}
              </span>
              <span
                className={`rounded border px-1.5 py-0.2 text-[10px] font-bold ${VERDICT_STYLES[strategy.verdict]}`}
              >
                {strategy.verdict}
              </span>
            </div>
            <h2
              className={`font-display font-bold tracking-wide text-[#f0e6d2] ${
                compactMode ? 'text-base' : 'text-xl'
              }`}
            >
              {myChampion.name}{' '}
              <span className="font-sans text-xs font-normal text-slate-400">contra</span>{' '}
              {laneOpponent.name}
            </h2>
          </div>
        </div>

        {/* Recommended Playstyle Pill */}
        <div className="inline-flex items-center gap-1.5 rounded-xl border border-[#c8aa6e]/40 bg-[#c8aa6e]/10 px-3 py-1.5 text-xs font-bold text-[#f0e6d2]">
          {strategy.verdict === 'Exigente' ? (
            <ShieldCheck className="h-3.5 w-3.5 text-amber-300" />
          ) : (
            <Flame className="h-3.5 w-3.5 text-[#c8aa6e]" />
          )}
          <span>{strategy.playstyleBadge}</span>
        </div>
      </div>

      {/* Phase Curve: Early / Mid / Late */}
      <div className="mb-3.5 grid grid-cols-3 gap-2">
        {(
          [
            { key: 'early', label: 'Early (Nvl 1-6)', value: strategy.phases.early },
            { key: 'mid', label: 'Mid (1-2 ítems)', value: strategy.phases.mid },
            { key: 'late', label: 'Late (5v5)', value: strategy.phases.late },
          ] as const
        ).map((phase) => (
          <div
            key={phase.key}
            className={`rounded-xl border px-2.5 py-2 text-center ${PHASE_STYLES[phase.value]}`}
          >
            <div className="text-[10px] font-medium opacity-80">{phase.label}</div>
            <div className="mt-0.5 font-display text-sm font-bold tracking-wide">
              {phase.value}
            </div>
          </div>
        ))}
      </div>

      {/* 2-3 Concrete Tactical Tips */}
      <div className="mb-3.5 space-y-2 rounded-xl border border-slate-800/80 bg-[#0b111e]/80 p-3">
        <div className="flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-slate-300 uppercase">
          <Swords className="h-3.5 w-3.5 text-[#c8aa6e]" />
          <span>Plan táctico del enfrentamiento</span>
        </div>
        <ul className="space-y-1.5">
          {strategy.tips.map((tip, idx) => (
            <li
              key={idx}
              className="flex items-start gap-2 text-xs leading-relaxed text-slate-300"
            >
              <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0ac8b9]" />
              <span>{tip}</span>
            </li>
          ))}
        </ul>
      </div>

      {/* Adapted Skill Guide */}
      <SkillGuideSection guide={strategy.skillGuide} compactMode={compactMode} />
    </section>
  )
}
