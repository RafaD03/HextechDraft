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
    <div className="rounded-xl border border-slate-800/90 bg-[#0b111e]/90 p-2.5">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-1.5">
        <div className="flex items-center gap-1.5">
          <Sparkles className="h-3 w-3 text-[#0ac8b9]" />
          <span className="text-[10px] font-bold tracking-wider text-[#f0e6d2] uppercase">
            Guía de Habilidades
          </span>
        </div>
        <span className="rounded border border-[#0ac8b9]/30 bg-[#0ac8b9]/10 px-1.5 py-0.2 text-[9px] font-semibold text-[#7cece2]">
          {guide.adaptationTag}
        </span>
      </div>

      <div
        className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800/80 bg-[#11192a]/85 px-2.5 py-1.5 ${
          compactMode ? 'flex-col items-start' : ''
        }`}
      >
        {/* First 3 levels */}
        <div className="flex items-center gap-1.5">
          <span className="text-[9px] font-semibold tracking-wider text-slate-400 uppercase">
            Nvl 1–3
          </span>
          <div className="flex items-center gap-1">
            {guide.firstThreeLevels.map((skill, idx) => (
              <div key={`${skill}-${idx}`} className="flex items-center gap-1">
                <span
                  className={`flex h-6 w-6 items-center justify-center rounded-md border font-display text-xs font-bold ${SKILL_KEY_STYLES[skill]}`}
                  title={`Nivel ${idx + 1}: ${skill}`}
                >
                  {skill}
                </span>
                {idx < 2 && <ArrowRight className="h-3 w-3 shrink-0 text-slate-600" />}
              </div>
            ))}
          </div>
        </div>

        {/* Max order */}
        <div className="flex items-center gap-1.5">
          <span className="text-[9px] font-semibold tracking-wider text-slate-400 uppercase">
            Maxeo
          </span>
          <div className="flex items-center gap-1">
            {guide.maxOrder.map((skill, idx) => (
              <div key={`${skill}-${idx}`} className="flex items-center gap-1">
                <span
                  className={`flex h-6 w-6 items-center justify-center rounded-md border font-display text-xs font-bold ${SKILL_KEY_STYLES[skill]}`}
                >
                  {skill}
                </span>
                {idx < guide.maxOrder.length - 1 && (
                  <span className="text-[10px] font-bold text-slate-500">&gt;</span>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      <p className="mt-1.5 line-clamp-2 text-[11px] leading-snug text-slate-300" title={guide.reason}>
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
      <section className="rounded-2xl border border-slate-800/90 bg-[#11192a]/90 p-3 shadow-xl shadow-black/30">
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Compass className="h-3.5 w-3.5 text-[#c8aa6e]" />
            <h2 className="font-display text-base font-bold tracking-wide text-[#f0e6d2]">
              Plan de Línea · {myChampion.name}
            </h2>
          </div>
          <span className="text-[10px] text-slate-400">
            Añade rival en {ROLE_LABELS[userRole]} para adaptar el plan
          </span>
        </div>
        <SkillGuideSection guide={baseGuide} compactMode={compactMode} />
      </section>
    )
  }

  return (
    <section className="rounded-2xl border border-[#c8aa6e]/35 bg-gradient-to-br from-[#141f35] via-[#11192a] to-[#101829] p-3 shadow-xl shadow-black/35">
      {/* Header: My Champion vs Lane Opponent */}
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/90 pb-2.5">
        <div className="flex items-center gap-2">
          <ChampionAvatar
            champion={myChampion}
            size="sm"
            ringClassName="border-2 border-[#0ac8b9]"
          />
          <div className="flex h-6 w-6 items-center justify-center rounded-full border border-slate-700 bg-[#0b111e] font-display text-[10px] font-bold text-[#c8aa6e]">
            VS
          </div>
          <ChampionAvatar
            champion={laneOpponent}
            size="sm"
            ringClassName="border-2 border-rose-400/80"
          />
          <div className="min-w-0 pl-0.5">
            <div className="flex flex-wrap items-center gap-1">
              <span className="text-[9px] font-bold tracking-wider text-[#0ac8b9] uppercase">
                {ROLE_LABELS[userRole]}
              </span>
              <span
                className={`rounded border px-1.5 py-0.2 text-[9px] font-bold ${VERDICT_STYLES[strategy.verdict]}`}
              >
                {strategy.verdict}
              </span>
            </div>
            <h2 className="truncate font-display text-base leading-tight font-bold tracking-wide text-[#f0e6d2]">
              {myChampion.name}{' '}
              <span className="font-sans text-[10px] font-normal text-slate-400">vs</span>{' '}
              {laneOpponent.name}
            </h2>
          </div>
        </div>

        {/* Recommended Playstyle Pill */}
        <div className="inline-flex items-center gap-1 rounded-lg border border-[#c8aa6e]/40 bg-[#c8aa6e]/10 px-2 py-1 text-[10px] font-bold text-[#f0e6d2]">
          {strategy.verdict === 'Exigente' ? (
            <ShieldCheck className="h-3 w-3 text-amber-300" />
          ) : (
            <Flame className="h-3 w-3 text-[#c8aa6e]" />
          )}
          <span className="truncate">{strategy.playstyleBadge}</span>
        </div>
      </div>

      {/* Phase Curve: Early / Mid / Late */}
      <div className="mb-2.5 grid grid-cols-3 gap-1.5">
        {(
          [
            { key: 'early', label: 'Early (1–6)', value: strategy.phases.early },
            { key: 'mid', label: 'Mid (1–2 ítem)', value: strategy.phases.mid },
            { key: 'late', label: 'Late (5v5)', value: strategy.phases.late },
          ] as const
        ).map((phase) => (
          <div
            key={phase.key}
            className={`rounded-lg border px-2 py-1.5 text-center ${PHASE_STYLES[phase.value]}`}
          >
            <div className="text-[9px] font-medium opacity-80">{phase.label}</div>
            <div className="font-display text-xs font-bold tracking-wide">
              {phase.value}
            </div>
          </div>
        ))}
      </div>

      {/* 2-3 Concrete Tactical Tips */}
      <div className="mb-2.5 space-y-1 rounded-xl border border-slate-800/80 bg-[#0b111e]/80 p-2.5">
        <div className="flex items-center gap-1.5 text-[10px] font-bold tracking-wider text-slate-300 uppercase">
          <Swords className="h-3 w-3 text-[#c8aa6e]" />
          <span>Plan táctico del enfrentamiento</span>
        </div>
        <ul className="space-y-1">
          {strategy.tips.map((tip, idx) => (
            <li
              key={idx}
              className="flex items-start gap-1.5 text-[11px] leading-snug text-slate-300"
            >
              <Lightbulb className="mt-0.5 h-3 w-3 shrink-0 text-[#0ac8b9]" />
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
