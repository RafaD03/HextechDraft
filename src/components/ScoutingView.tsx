import {
  AlertTriangle,
  Flame,
  KeyRound,
  Loader2,
  Radar,
  RefreshCw,
  Shuffle,
  Star,
  TrendingUp,
  Zap,
} from 'lucide-react'
import { useMemo } from 'react'
import { ROLE_LABELS } from '../data/constants'
import type {
  Champion,
  LcuStatus,
  RiotApiSettings,
  ScoutBadgeType,
  ScoutPlayerReport,
  TeamDraft,
} from '../types/lol'
import { buildDemoScoutPlayers } from '../utils/demoScouting'
import { ChampionAvatar } from './ChampionAvatar'
import { RoleIcon } from './RoleIcon'

interface ScoutingViewProps {
  allyDraft: TeamDraft
  enemyDraft: TeamDraft
  championsById: Record<string, Champion>
  lcuStatus: LcuStatus
  riotSettings: RiotApiSettings
  livePlayers: ScoutPlayerReport[] | null
  scoutSource: 'lcu' | 'riot-api' | 'demo'
  scoutMessage: string | null
  scoutingLoading: boolean
  compactMode?: boolean
  onRefreshLcuScout: () => void
  onRunRiotApiFallback: () => void
  onOpenSettings: () => void
}

const BADGE_STYLES: Record<ScoutBadgeType, string> = {
  otp: 'border-amber-400/50 bg-amber-500/15 text-amber-200',
  winstreak: 'border-emerald-400/50 bg-emerald-500/15 text-emerald-300',
  tilted: 'border-rose-500/50 bg-rose-500/15 text-rose-200',
  autofill: 'border-orange-400/50 bg-orange-500/15 text-orange-200',
  high_wr: 'border-cyan-400/50 bg-cyan-500/15 text-cyan-200',
}

function BadgeIcon({ type }: { type: ScoutBadgeType }) {
  switch (type) {
    case 'otp':
      return <Star className="h-3 w-3 fill-amber-300 text-amber-300" />
    case 'winstreak':
      return <Flame className="h-3 w-3 text-emerald-400" />
    case 'tilted':
      return <AlertTriangle className="h-3 w-3 text-rose-400" />
    case 'autofill':
      return <Shuffle className="h-3 w-3 text-orange-300" />
    case 'high_wr':
      return <TrendingUp className="h-3 w-3 text-cyan-300" />
  }
}

export function ScoutingView({
  allyDraft,
  enemyDraft,
  championsById,
  lcuStatus,
  riotSettings,
  livePlayers,
  scoutSource,
  scoutMessage,
  scoutingLoading,
  compactMode = false,
  onRefreshLcuScout,
  onRunRiotApiFallback,
  onOpenSettings,
}: ScoutingViewProps) {
  const isDev = import.meta.env.DEV
  const isDemo = !livePlayers || livePlayers.length === 0
  const demoPlayers = useMemo(
    () => (isDemo && isDev ? buildDemoScoutPlayers(allyDraft, enemyDraft) : []),
    [isDemo, isDev, allyDraft, enemyDraft]
  )
  const playersToDisplay = isDemo ? demoPlayers : livePlayers

  const allies = playersToDisplay.filter((p) => p.side === 'ally')
  const enemies = playersToDisplay.filter((p) => p.side === 'enemy')
  const hasBackupApiKey = Boolean(riotSettings.apiKey.trim())
  const inActiveMatch = Boolean(lcuStatus.connected && (lcuStatus.inChampSelect || lcuStatus.inGame))

  const renderPlayerCard = (player: ScoutPlayerReport, idx: number) => {
    const champ = player.championId ? championsById[player.championId] : null
    const isEnemy = player.side === 'enemy'

    return (
      <div
        key={`${player.side}-${player.role}-${player.summonerName}-${idx}`}
        className={`rounded-xl border p-3 transition ${
          isEnemy
            ? 'border-rose-500/20 bg-[#151b2e]/95 hover:border-rose-400/45'
            : 'border-[#0ac8b9]/20 bg-[#121c30]/95 hover:border-[#0ac8b9]/45'
        }`}
      >
        <div className="flex items-start gap-3">
          {champ ? (
            <ChampionAvatar
              champion={champ}
              size="sm"
              ringClassName={
                isEnemy ? 'border border-rose-500/50' : 'border border-[#0ac8b9]/50'
              }
            />
          ) : (
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-700 bg-slate-900 text-slate-500">
              <RoleIcon role={player.role} className="h-4 w-4" />
            </div>
          )}

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center justify-between gap-1">
              <div className="flex min-w-0 items-center gap-1.5">
                <RoleIcon
                  role={player.role}
                  className={`h-3.5 w-3.5 shrink-0 ${
                    isEnemy ? 'text-rose-400' : 'text-[#0ac8b9]'
                  }`}
                />
                <span className="truncate text-xs font-bold text-slate-100">
                  {player.summonerName}
                </span>
              </div>
              <span
                className={`tabular-nums text-xs font-bold ${
                  player.winRate >= 55
                    ? 'text-emerald-400'
                    : player.winRate <= 47
                      ? 'text-rose-400'
                      : 'text-slate-300'
                }`}
              >
                {player.winRate}% WR
              </span>
            </div>

            <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-400">
              <span>{player.rank}</span>
              <span>•</span>
              <span>{champ ? champ.name : ROLE_LABELS[player.role]}</span>
              {typeof player.recentWinRate === 'number' && (
                <>
                  <span>•</span>
                  <span className="tabular-nums text-slate-300">
                    Reciente: {player.recentWinRate}%
                  </span>
                </>
              )}
              {player.kda !== '-' && (
                <>
                  <span>•</span>
                  <span className="tabular-nums text-slate-300">KDA {player.kda}</span>
                </>
              )}
            </div>

            {player.badges.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {player.badges.map((b, i) => (
                  <span
                    key={`${b.type}-${i}`}
                    className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-bold ${BADGE_STYLES[b.type]}`}
                  >
                    <BadgeIcon type={b.type} />
                    {b.label}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    )
  }

  return (
    <section className="space-y-4">
      {/* Header Banner */}
      <div className="rounded-2xl border border-slate-800/90 bg-[#11192a]/90 p-5 shadow-xl shadow-black/30">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Radar className="h-5 w-5 text-[#0ac8b9]" />
              <h2 className="font-display text-2xl font-bold tracking-wide text-[#f0e6d2]">
                Scouting Automático · Partida
              </h2>
              <span
                className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-bold uppercase ${
                  scoutSource === 'lcu'
                    ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-300'
                    : scoutSource === 'riot-api'
                      ? 'border-cyan-400/50 bg-cyan-500/15 text-cyan-200'
                      : 'border-amber-400/40 bg-amber-500/15 text-amber-200'
                }`}
              >
                {scoutSource === 'lcu' ? (
                  <>
                    <Zap className="h-3 w-3" />
                    LCU Automático (Sin API Key)
                  </>
                ) : scoutSource === 'riot-api' ? (
                  `Riot API (${riotSettings.region})`
                ) : isDev ? (
                  'Modo Demostración'
                ) : (
                  'En espera de partida'
                )}
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-400">
              En la app de escritorio lee automáticamente el rango y el historial reciente directamente desde tu cliente de LoL vía <strong>LCU API</strong> (sin API Key). Detecta <strong>OTP</strong>, <strong>Rachas</strong>, <strong>Tilted</strong> y <strong>Autofill</strong>.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {window.hextechElectron && (
              <button
                onClick={onRefreshLcuScout}
                disabled={scoutingLoading}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#0ac8b9]/50 bg-[#0ac8b9]/15 px-3 py-2 text-xs font-bold text-[#0ac8b9] transition hover:bg-[#0ac8b9]/25"
              >
                {scoutingLoading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="h-3.5 w-3.5" />
                )}
                Escanear vía LCU
              </button>
            )}

            {hasBackupApiKey && inActiveMatch && window.hextechElectron && (
              <button
                onClick={onRunRiotApiFallback}
                disabled={scoutingLoading}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-[#0b111e] px-3 py-2 text-xs font-semibold text-slate-300 transition hover:border-cyan-400/50 hover:text-cyan-200"
                title="Usar Riot API Key como respaldo"
              >
                <KeyRound className="h-3.5 w-3.5 text-[#c8aa6e]" />
                Respaldo Riot API
              </button>
            )}

            <button
              onClick={onOpenSettings}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700/90 bg-[#141d30] px-3 py-2 text-xs font-semibold text-slate-300 transition hover:border-[#c8aa6e]/60 hover:text-[#f0e6d2]"
            >
              <KeyRound className="h-3.5 w-3.5 text-[#c8aa6e]" />
              {hasBackupApiKey ? 'Ajustes (API respaldo)' : 'API Key opcional'}
            </button>
          </div>
        </div>

        {/* Status Info Strip */}
        <div
          className={`mt-4 rounded-xl border px-3.5 py-2.5 text-xs ${
            !isDemo
              ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-200'
              : 'border-slate-700/80 bg-[#0b111e]/90 text-slate-300'
          }`}
        >
          {!isDemo
            ? scoutMessage ||
              'Datos cargados automáticamente desde tu cliente de League of Legends vía LCU API.'
            : lcuStatus.connected
              ? scoutMessage ||
                'Cliente de LoL conectado. En cuanto entres en Selección de Campeones o pantalla de carga, el scouting automático por LCU mostrará los perfiles reales aquí.'
              : 'Mostrando vista de demostración sincronizada con el draft actual. Abre HextechDraft en Electron con League of Legends abierto para activar el scouting 100% automático por LCU sin necesitar API Key.'}
        </div>
      </div>

      {/* Ally vs Enemy Scout Cards */}
      {playersToDisplay.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-700/80 bg-[#10182a]/85 p-10 text-center">
          <Radar className="mx-auto mb-3 h-9 w-9 text-[#0ac8b9]/60" />
          <h3 className="font-display text-lg font-bold text-[#f0e6d2]">
            Esperando Selección de Campeones o Partida en curso
          </h3>
          <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-slate-400">
            En cuanto entres en una partida con League of Legends abierto, HextechDraft analizará automáticamente vía LCU el rango, winrate reciente, rachas y posibles OTP/Autofill de ambos equipos.
          </p>
        </div>
      ) : (
        <div
          className={`grid gap-4 ${
            compactMode ? 'grid-cols-1' : 'grid-cols-1 lg:grid-cols-2'
          }`}
        >
          {/* Allies */}
          <div className="space-y-2.5 rounded-2xl border border-[#0ac8b9]/25 bg-[#10182a]/90 p-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
              <h3 className="font-display text-lg font-bold text-[#0ac8b9]">
                Tu Equipo (Aliados)
              </h3>
              <span className="text-[11px] text-slate-400">{allies.length} jugadores</span>
            </div>
            <div className="space-y-2.5">
              {allies.map((player, idx) => renderPlayerCard(player, idx))}
            </div>
          </div>

          {/* Enemies */}
          <div className="space-y-2.5 rounded-2xl border border-rose-500/25 bg-[#121628]/90 p-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
              <h3 className="font-display text-lg font-bold text-rose-400">
                Equipo Enemigo (Objetivos prioritarios)
              </h3>
              <span className="text-[11px] text-slate-400">{enemies.length} jugadores</span>
            </div>
            <div className="space-y-2.5">
              {enemies.map((player, idx) => renderPlayerCard(player, idx))}
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
