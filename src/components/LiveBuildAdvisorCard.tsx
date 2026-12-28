import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Coins,
  FlaskConical,
  Radio,
  RotateCw,
  ShoppingBag,
  Sparkles,
  Square,
  Swords,
  Users,
} from 'lucide-react'
import type {
  Champion,
  LiveBuildAdvice,
  LiveGamePhase,
  LiveGameSnapshot,
  LiveMomentumState,
  NextItemSuggestion,
} from '../types/lol'
import { LIVE_SIMULATION_SCENARIOS } from '../utils/liveBuildAdvisor'

function getPhasePillClass(phase: LiveGamePhase): string {
  if (phase === 'early') {
    return 'border-cyan-500/40 bg-cyan-500/12 text-cyan-200'
  }
  if (phase === 'late') {
    return 'border-violet-500/45 bg-violet-500/15 text-violet-200'
  }
  return 'border-[#c8aa6e]/45 bg-[#c8aa6e]/12 text-[#f0e6d2]'
}

function getMomentumPillClass(state: LiveMomentumState): string {
  if (state === 'ahead') {
    return 'border-emerald-500/45 bg-emerald-500/15 text-emerald-200'
  }
  if (state === 'behind') {
    return 'border-rose-500/45 bg-rose-500/15 text-rose-200'
  }
  return 'border-slate-700 bg-slate-800/80 text-slate-300'
}

interface LiveBuildAdvisorCardProps {
  myChampion: Champion
  liveGame: LiveGameSnapshot | null
  advice: LiveBuildAdvice | null
  simScenarioIndex: number
  compactMode?: boolean
  onStartOrCycleSimulation: () => void
  onStopSimulation: () => void
}

function formatGameTime(seconds: number): string {
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

function SuggestionCard({
  title,
  suggestion,
  isPrimary,
}: {
  title: string
  suggestion: NextItemSuggestion
  isPrimary: boolean
}) {
  return (
    <div
      className={`rounded-xl border p-3 transition ${
        isPrimary
          ? 'border-[#c8aa6e]/55 bg-gradient-to-br from-[#1b2439] via-[#141d31] to-[#111829] shadow-md shadow-[#c8aa6e]/10'
          : 'border-slate-800 bg-[#0d1424]/90'
      }`}
    >
      <div className="mb-2 flex flex-wrap items-center justify-between gap-1.5">
        <span
          className={`text-[10px] font-bold tracking-wider uppercase ${
            isPrimary ? 'text-[#c8aa6e]' : 'text-slate-400'
          }`}
        >
          {title}
        </span>
        <div className="flex items-center gap-1.5">
          <span className="rounded bg-[#0ac8b9]/15 px-1.5 py-0.5 text-[10px] font-bold text-[#7cece2]">
            {suggestion.tag}
          </span>
          {suggestion.canAfford ? (
            <span className="inline-flex items-center gap-1 rounded border border-emerald-400/50 bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
              <CheckCircle2 className="h-3 w-3" />
              ¡Puedes comprarlo!
            </span>
          ) : (
            <span className="tabular-nums rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300">
              Faltan {suggestion.goldNeeded}g
            </span>
          )}
        </div>
      </div>

      <div className="flex items-start gap-3">
        <img
          src={suggestion.item.iconUrl}
          alt={suggestion.item.name}
          className={`h-12 w-12 shrink-0 rounded-xl border-2 object-cover ${
            isPrimary ? 'border-[#c8aa6e]/80' : 'border-slate-700'
          }`}
        />
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <h4 className="truncate font-display text-base font-bold text-white">
              {suggestion.item.name}
            </h4>
            <span className="tabular-nums shrink-0 text-xs font-bold text-[#c8aa6e]">
              {suggestion.item.gold}g
            </span>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-slate-300">
            {suggestion.reason}
          </p>
        </div>
      </div>
    </div>
  )
}

export function LiveBuildAdvisorCard({
  myChampion,
  liveGame,
  advice,
  simScenarioIndex,
  compactMode = false,
  onStartOrCycleSimulation,
  onStopSimulation,
}: LiveBuildAdvisorCardProps) {
  // Idle state: no active live game & simulation off
  if (!liveGame || !advice) {
    return (
      <section
        className={`rounded-2xl border border-slate-800/90 bg-[#11192a]/90 shadow-xl shadow-black/30 ${
          compactMode ? 'p-3.5' : 'p-4'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#0ac8b9]/35 bg-[#0ac8b9]/10">
              <ShoppingBag className="h-5 w-5 text-[#0ac8b9]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-display text-lg font-bold tracking-wide text-[#f0e6d2]">
                  Asesor de Siguiente Objeto en Vivo
                </h2>
                <span className="rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 text-[10px] font-semibold text-slate-400">
                  Live Client API :2999
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Analiza automáticamente tu oro, tu inventario y los objetos/KDA enemigos cada 4.5s al entrar en partida.
              </p>
            </div>
          </div>

          {import.meta.env.DEV ? (
            <button
              onClick={onStartOrCycleSimulation}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#0ac8b9]/50 bg-[#0ac8b9]/15 px-3.5 py-2 text-xs font-bold text-[#0ac8b9] transition hover:bg-[#0ac8b9]/25"
            >
              <FlaskConical className="h-3.5 w-3.5" />
              Simular partida en vivo
            </button>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700/80 bg-[#0b111e] px-3 py-1.5 text-[11px] font-semibold text-slate-400">
              <Radio className="h-3.5 w-3.5 text-slate-500" />
              En espera de partida
            </span>
          )}
        </div>
      </section>
    )
  }

  return (
    <section
      className={`rounded-2xl border border-[#0ac8b9]/45 bg-gradient-to-br from-[#122036] via-[#11192a] to-[#101829] shadow-xl shadow-black/40 ${
        compactMode ? 'p-3.5' : 'p-5'
      }`}
    >
      {/* Header */}
      <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/90 pb-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Radio
              className={`h-4 w-4 ${
                liveGame.isSimulated
                  ? 'text-amber-300'
                  : 'animate-pulse text-emerald-400'
              }`}
            />
            <h2 className="font-display text-lg font-bold tracking-wide text-[#f0e6d2]">
              Siguiente Objeto en Vivo · {myChampion.name}
            </h2>
            <span
              className={`rounded-md border px-2 py-0.5 text-[10px] font-bold uppercase ${
                liveGame.isSimulated
                  ? 'border-amber-400/50 bg-amber-500/15 text-amber-200'
                  : 'border-emerald-400/50 bg-emerald-500/15 text-emerald-300'
              }`}
            >
              {liveGame.isSimulated
                ? `Simulación (${simScenarioIndex + 1}/${LIVE_SIMULATION_SCENARIOS.length})`
                : 'Live Client :2999'}
            </span>
          </div>
          {liveGame.scenarioName && (
            <p className="mt-0.5 text-xs text-amber-200/80">
              Escenario activo: {liveGame.scenarioName}
            </p>
          )}
        </div>

        {/* Controls */}
        <div className="flex items-center gap-1.5">
          {liveGame.isSimulated && (
            <>
              <button
                onClick={onStartOrCycleSimulation}
                className="inline-flex items-center gap-1 rounded-lg border border-[#0ac8b9]/45 bg-[#0ac8b9]/12 px-2.5 py-1.5 text-[11px] font-bold text-[#0ac8b9] transition hover:bg-[#0ac8b9]/22"
                title="Probar otro escenario de partida en vivo"
              >
                <RotateCw className="h-3 w-3" />
                Otro escenario
              </button>
              <button
                onClick={onStopSimulation}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-[11px] font-semibold text-slate-300 transition hover:border-rose-500/50 hover:text-rose-300"
              >
                <Square className="h-3 w-3" />
                Salir
              </button>
            </>
          )}
        </div>
      </div>

      {/* Live Player Telemetry Strip (Gold, Level, Timer, Current Inventory) */}
      <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-slate-800/80 bg-[#0b111e]/90 px-3 py-2">
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <span className="flex items-center gap-1 font-bold text-[#f0e6d2]">
            <Coins className="h-3.5 w-3.5 text-[#c8aa6e]" />
            <span className="tabular-nums text-[#c8aa6e]">
              {liveGame.me.currentGold.toLocaleString('es-ES')}g
            </span>
          </span>
          <span className="text-slate-600">|</span>
          <span className="tabular-nums font-semibold text-slate-300">
            Nvl {liveGame.me.level}
          </span>
          <span className="text-slate-600">|</span>
          <span className="tabular-nums text-slate-300">
            {liveGame.me.kills}/{liveGame.me.deaths}/{liveGame.me.assists}
          </span>
          <span className="text-slate-600">|</span>
          <span className="flex items-center gap-1 tabular-nums text-slate-400">
            <Clock className="h-3 w-3" />
            {formatGameTime(liveGame.gameTime)}
          </span>
        </div>

        {/* Owned Completed Items (Filtered out from suggestions) */}
        <div className="flex items-center gap-1.5">
          <span className="text-[10px] font-semibold text-slate-500 uppercase">
            Ya tienes:
          </span>
          {advice.myCompletedItems.length === 0 ? (
            <span className="text-[10px] text-slate-500">Sin objetos completos</span>
          ) : (
            advice.myCompletedItems.map((it) => (
              <img
                key={it.id}
                src={it.iconUrl}
                alt={it.name}
                title={`Ya comprado: ${it.name}`}
                className="h-6 w-6 rounded border border-slate-700 object-cover opacity-85"
              />
            ))
          )}
        </div>
      </div>

      {/* Context Pills: Phase / Lane Momentum / Team Momentum */}
      {advice.context && (
        <div className="mb-3 flex flex-wrap items-center gap-1.5">
          <span
            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-bold ${getPhasePillClass(
              advice.context.phase
            )}`}
          >
            <Clock className="h-3 w-3 shrink-0" />
            {advice.context.phaseLabel}
          </span>
          <span
            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-semibold ${getMomentumPillClass(
              advice.context.laneStatus
            )}`}
          >
            <Swords className="h-3 w-3 shrink-0" />
            {advice.context.laneLabel}
          </span>
          <span
            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-semibold ${getMomentumPillClass(
              advice.context.teamStatus
            )}`}
          >
            <Users className="h-3 w-3 shrink-0" />
            {advice.context.teamLabel}
          </span>
        </div>
      )}

      {/* Detected Real Threats */}
      {advice.threats.length > 0 && (
        <div className="mb-3.5 flex flex-wrap gap-1.5">
          {advice.threats.map((t) => (
            <span
              key={t.id}
              className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-semibold ${
                t.severity === 'danger'
                  ? 'border-rose-500/45 bg-rose-500/15 text-rose-200'
                  : t.severity === 'warning'
                    ? 'border-amber-500/45 bg-amber-500/15 text-amber-200'
                    : 'border-cyan-500/40 bg-cyan-500/12 text-cyan-200'
              }`}
            >
              {t.severity === 'info' ? (
                <Sparkles className="h-3 w-3 shrink-0" />
              ) : (
                <AlertTriangle className="h-3 w-3 shrink-0" />
              )}
              {t.label}
            </span>
          ))}
        </div>
      )}

      {/* Primary + Alternative Next-Item Recommendations */}
      <div
        className={`grid gap-3 ${
          compactMode ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-2'
        }`}
      >
        <SuggestionCard
          title="1. Siguiente compra recomendada"
          suggestion={advice.primary}
          isPrimary
        />
        <SuggestionCard
          title="2. Alternativa situacional"
          suggestion={advice.alternative}
          isPrimary={false}
        />
      </div>
    </section>
  )
}
