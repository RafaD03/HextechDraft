import {
  Activity,
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Database,
  HelpCircle,
  Layers,
  Loader2,
  Maximize2,
  PanelRightClose,
  Pause,
  Pin,
  PinOff,
  Play,
  Radar,
  Radio,
  Settings,
  Star,
  Swords,
  TrendingUp,
  Users,
  WifiOff,
  X,
  Zap,
} from 'lucide-react'
import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { BanSuggestionsBar } from './components/BanSuggestionsBar'
import { BuildsPanel } from './components/BuildsPanel'
import { EnemyCountersPanel } from './components/EnemyCountersPanel'
import { EnemyDraftBar } from './components/EnemyDraftBar'
import { LaneStrategyCard } from './components/LaneStrategyCard'
import { LiveBuildAdvisorCard } from './components/LiveBuildAdvisorCard'
import { OverlayHud } from './components/OverlayHud'
import { RecommendationsPanel } from './components/RecommendationsPanel'
import { RunesPanel } from './components/RunesPanel'
import { TeamCompPanel } from './components/TeamCompPanel'
import { UpdateBanner } from './components/UpdateBanner'

const TierListView = lazy(() =>
  import('./components/TierListView').then((m) => ({ default: m.TierListView }))
)
const ScoutingView = lazy(() =>
  import('./components/ScoutingView').then((m) => ({ default: m.ScoutingView }))
)
const SettingsModal = lazy(() =>
  import('./components/SettingsModal').then((m) => ({ default: m.SettingsModal }))
)
const ChampionPickerModal = lazy(() =>
  import('./components/ChampionPickerModal').then((m) => ({
    default: m.ChampionPickerModal,
  }))
)
const ChampionPoolModal = lazy(() =>
  import('./components/ChampionPoolModal').then((m) => ({
    default: m.ChampionPoolModal,
  }))
)
const OnboardingModal = lazy(() =>
  import('./components/OnboardingModal').then((m) => ({
    default: m.OnboardingModal,
  }))
)
import { ROLE_LABELS, ROLES, SAMPLE_ENEMY_DRAFTS } from './data/constants'
import { createFallbackAssets, loadDataDragonAssets } from './services/ddragon'
import {
  applyTierListMetaToAssets,
  fetchLiveChampionMeta,
  fetchLiveTierListMeta,
} from './services/metaClient'
import type {
  ChampionLiveMeta,
  ChampionPool,
  DDragonAssets,
  EnemyDraft,
  LcuChampSelectSession,
  LcuStatus,
  LiveGameSnapshot,
  OverlayDataSnapshot,
  OverlayState,
  RiotApiSettings,
  Role,
  ScoutPlayerReport,
  TeamDraft,
  UpdaterState,
} from './types/lol'
import { analyzeTeamComps, getBanSuggestions } from './utils/draftAnalysis'
import { buildLcuItemSetPayload, buildSituationalItems } from './utils/itemBuilds'
import {
  buildSimulatedLiveGame,
  computeLiveNextItemAdvice,
  LIVE_SIMULATION_SCENARIOS,
} from './utils/liveBuildAdvisor'
import { buildLaneStrategy, buildSkillGuide } from './utils/matchupGuide'
import { getRecommendations } from './utils/recommender'
import {
  hasSeenOnboarding,
  loadChampionPool,
  loadRiotSettings,
  markOnboardingSeen,
  saveChampionPool,
  saveRiotSettings,
  toggleChampionInPool,
} from './utils/storage'

const IS_DEV = import.meta.env.DEV

type ActiveTab = 'draft' | 'tierlist' | 'scouting'
type DraftLowerTab = 'plan-build' | 'live' | 'comp'

interface ToastState {
  message: string
  variant: 'success' | 'error' | 'info'
}

const INITIAL_ENEMY_DRAFT: EnemyDraft = IS_DEV
  ? {
      top: 'darius',
      jungle: 'leesin',
      mid: 'ahri',
      adc: 'jinx',
      support: 'thresh',
    }
  : {
      top: null,
      jungle: null,
      mid: null,
      adc: null,
      support: null,
    }

const INITIAL_ALLY_DRAFT: TeamDraft = IS_DEV
  ? {
      top: 'ornn',
      jungle: 'vi',
      mid: null,
      adc: 'caitlyn',
      support: 'lulu',
    }
  : {
      top: null,
      jungle: null,
      mid: null,
      adc: null,
      support: null,
    }

const INITIAL_LCU_STATUS: LcuStatus = {
  connected: false,
  inChampSelect: false,
  inGame: false,
  phase: 'None',
  summonerName: null,
  port: null,
  source: null,
}

const ALL_ROLE_IDS: Role[] = ROLES.map((r) => r.id)

export function App() {
  const isDesktop = Boolean(window.hextechElectron?.isDesktop)

  const [assets, setAssets] = useState<DDragonAssets>(() => createFallbackAssets())
  const [loadingDDragon, setLoadingDDragon] = useState(true)
  const [ddragonError, setDdragonError] = useState<string | null>(null)
  const [tierMetaLive, setTierMetaLive] = useState(false)
  const [championMetaEntry, setChampionMetaEntry] = useState<{
    key: string
    data: ChampionLiveMeta
  } | null>(null)

  const [lcuStatus, setLcuStatus] = useState<LcuStatus>(INITIAL_LCU_STATUS)
  const [lcuSession, setLcuSession] = useState<LcuChampSelectSession | null>(null)
  const [autoSyncEnabled, setAutoSyncEnabled] = useState(true)

  const [compactMode, setCompactMode] = useState(false)
  const [alwaysOnTop, setAlwaysOnTop] = useState(false)

  const [riotSettings, setRiotSettings] = useState<RiotApiSettings>(() => loadRiotSettings())
  const [settingsModalOpen, setSettingsModalOpen] = useState(false)
  const [onboardingOpen, setOnboardingOpen] = useState<boolean>(() => !hasSeenOnboarding())

  // Overlay state (Electron real window OR Web floating HUD preview)
  const [overlayState, setOverlayState] = useState<OverlayState>(() => {
    const saved = loadRiotSettings()
    return {
      visible: false,
      shortcutRegistered: true,
      shortcut: saved.overlayShortcut,
      scale: saved.overlayScale,
    }
  })

  // Automatic LCU Scouting state
  const [liveScoutPlayers, setLiveScoutPlayers] = useState<ScoutPlayerReport[] | null>(null)
  const [scoutSource, setScoutSource] = useState<'lcu' | 'riot-api' | 'demo'>('demo')
  const [scoutMessage, setScoutMessage] = useState<string | null>(null)
  const [scoutingLoading, setScoutingLoading] = useState(false)

  // Live Client Data API (127.0.0.1:2999) + Simulation mode state
  const [liveGameData, setLiveGameData] = useState<LiveGameSnapshot | null>(null)
  const [simLiveEnabled, setSimLiveEnabled] = useState(false)
  const [simScenarioIndex, setSimScenarioIndex] = useState(0)

  // Auto-updater state (electron-updater)
  const [updaterState, setUpdaterState] = useState<UpdaterState>({
    status: 'idle',
    currentVersion: '1.0.0',
    latestVersion: null,
    percent: 0,
    message: null,
  })
  const [updateBannerDismissed, setUpdateBannerDismissed] = useState(false)

  // Persisted Champion Pool
  const [championPool, setChampionPool] = useState<ChampionPool>(() => loadChampionPool())
  const [prioritizePool, setPrioritizePool] = useState(true)
  const [poolModalOpen, setPoolModalOpen] = useState(false)

  const [activeTab, setActiveTab] = useState<ActiveTab>('draft')
  const [draftLowerTab, setDraftLowerTab] = useState<DraftLowerTab>('plan-build')
  const [userRole, setUserRole] = useState<Role>('mid')
  const [enemyDraft, setEnemyDraft] = useState<EnemyDraft>(INITIAL_ENEMY_DRAFT)
  const [allyTeammates, setAllyTeammates] = useState<TeamDraft>(INITIAL_ALLY_DRAFT)
  const [inspectedEnemyId, setInspectedEnemyId] = useState<string | null>(
    IS_DEV ? 'ahri' : null
  )
  const [sampleIndex, setSampleIndex] = useState(0)

  const [pickerMode, setPickerMode] = useState<
    { type: 'enemy'; role: Role } | { type: 'ally'; role: Role } | { type: 'self' } | null
  >(null)

  const [toast, setToast] = useState<ToastState | null>(null)

  const lastSyncedLocalChampRef = useRef<number | null>(null)
  const lastAutoImportedBuildKeyRef = useRef<string>('')
  const wasInMatchRef = useRef(false)
  const lastScoutTriggerKeyRef = useRef<string>('')
  const overlayScaleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    return () => {
      if (overlayScaleTimerRef.current !== null) {
        clearTimeout(overlayScaleTimerRef.current)
        overlayScaleTimerRef.current = null
      }
    }
  }, [])

  const showToast = useCallback(
    (message: string, variant: ToastState['variant'] = 'success') => {
      setToast({ message, variant })
    },
    []
  )

  // 1. Load live Riot Data Dragon bundle + merge real OP.GG meta tier list
  useEffect(() => {
    let cancelled = false
    loadDataDragonAssets()
      .then((liveAssets) => {
        if (cancelled) return
        setAssets(liveAssets)
        setDdragonError(null)
        setLoadingDDragon(false)

        // Enrich all 173 champions with real OP.GG patch WR/PR/BR/Tier & Counters
        fetchLiveTierListMeta(liveAssets.version)
          .then((tierMeta) => {
            if (cancelled || !tierMeta) return
            setAssets((current) => applyTierListMetaToAssets(current, tierMeta))
            setTierMetaLive(true)
          })
          .catch(() => {})
      })
      .catch((err: unknown) => {
        if (cancelled) return
        setDdragonError(err instanceof Error ? err.message : 'Sin conexión a Data Dragon')
        setLoadingDDragon(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  // 2. Subscribe to Electron LCU status, Champ Select/Gameflow, Window & Overlay state
  useEffect(() => {
    const api = window.hextechElectron
    if (!api) return

    let active = true
    api
      .getLcuStatus()
      .then((status) => {
        if (active && status) setLcuStatus(status)
      })
      .catch(() => {})

    api
      .getWindowState?.()
      .then((winState) => {
        if (active && winState) setAlwaysOnTop(Boolean(winState.alwaysOnTop))
      })
      .catch(() => {})

    // Sync persisted Overlay shortcut & scale to Electron immediately on startup
    const savedSettings = loadRiotSettings()
    if (api.setOverlayShortcut) {
      api
        .setOverlayShortcut(savedSettings.overlayShortcut)
        .then((st) => {
          if (active && st) setOverlayState(st)
        })
        .catch(() => {})
    } else {
      api
        .getOverlayState?.()
        .then((st) => {
          if (active && st) setOverlayState(st)
        })
        .catch(() => {})
    }

    if (api.setOverlayScale) {
      api
        .setOverlayScale(savedSettings.overlayScale)
        .then((st) => {
          if (active && st) setOverlayState(st)
        })
        .catch(() => {})
    }

    if (api.setAutoAccept) {
      api.setAutoAccept(savedSettings.autoAcceptMatch).catch(() => {})
    }

    if (api.setAutoToggleOverlay) {
      api.setAutoToggleOverlay(savedSettings.autoToggleOverlayInGame).catch(() => {})
    }

    api
      .getLiveGameData?.()
      .then((snap) => {
        if (active) setLiveGameData(snap ?? null)
      })
      .catch(() => {})

    api
      .getUpdaterState?.()
      .then((st) => {
        if (active && st) setUpdaterState(st)
      })
      .catch(() => {})

    const unsubStatus = api.onLcuStatus((status) => setLcuStatus(status))
    const unsubChampSelect = api.onChampSelect((session) => setLcuSession(session))
    const unsubMatchAccepted = api.onMatchAccepted?.(() => {
      showToast('¡Partida encontrada y aceptada automáticamente!', 'success')
    })
    const unsubOverlay = api.onOverlayState?.((st) => setOverlayState(st))
    const unsubLiveGame = api.onLiveGameUpdate?.((snap) => setLiveGameData(snap ?? null))
    const unsubUpdater = api.onUpdaterStatus?.((st) => {
      setUpdaterState(st)
      if (st.status === 'available' || st.status === 'downloaded') {
        setUpdateBannerDismissed(false)
      }
    })

    return () => {
      active = false
      unsubStatus()
      unsubChampSelect()
      if (unsubMatchAccepted) unsubMatchAccepted()
      if (unsubOverlay) unsubOverlay()
      if (unsubLiveGame) unsubLiveGame()
      if (unsubUpdater) unsubUpdater()
    }
  }, [showToast])

  // Web-mode keyboard shortcut listener matching the currently selected overlay shortcut
  useEffect(() => {
    if (isDesktop) return
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        return
      }
      const sc = overlayState.shortcut
      const matched =
        (sc === 'F8' && e.key === 'F8') ||
        (sc === 'Insert' && e.key === 'Insert') ||
        (sc === 'F9' && e.key === 'F9') ||
        (sc === 'Ctrl+Shift+H' &&
          e.ctrlKey &&
          e.shiftKey &&
          (e.key === 'h' || e.key === 'H'))
      if (matched) {
        e.preventDefault()
        setOverlayState((prev) => ({ ...prev, visible: !prev.visible }))
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isDesktop, overlayState.shortcut])

  // 3. Automatic LCU Scouting runner (NO Riot API Key required!)
  const runLcuAutoScout = useCallback(async () => {
    const api = window.hextechElectron
    if (!api?.scoutLcuLobby) return

    setScoutingLoading(true)
    try {
      const res = await api.scoutLcuLobby()
      if (res.ok && res.players.length > 0) {
        const mapped = res.players.map((p) => {
          const resolvedChamp = p.championKey ? assets.championsByKey[p.championKey] : null
          return {
            ...p,
            championId: resolvedChamp?.id ?? p.championId,
          }
        })
        setLiveScoutPlayers(mapped)
        setScoutSource('lcu')
        setScoutMessage(res.message ?? null)
      } else {
        setLiveScoutPlayers(null)
        setScoutSource('demo')
        setScoutMessage(res.message ?? null)
      }
    } catch (err) {
      setLiveScoutPlayers(null)
      setScoutSource('demo')
      setScoutMessage(err instanceof Error ? err.message : 'Error consultando LCU.')
    } finally {
      setScoutingLoading(false)
    }
  }, [assets.championsByKey])

  // Optional Riot API Key backup runner
  const runRiotApiBackupScout = useCallback(async () => {
    const api = window.hextechElectron
    if (!api?.scoutLiveLobby || !riotSettings.apiKey.trim() || !lcuSession) return

    setScoutingLoading(true)
    try {
      const payloadPlayers = [
        ...lcuSession.allies.map((p, idx) => ({
          side: 'ally' as const,
          summonerId: p.summonerId,
          puuid: p.puuid,
          championKey: p.championId,
          role: p.role ?? ROLES[idx % 5].id,
        })),
        ...lcuSession.enemies.map((p, idx) => ({
          side: 'enemy' as const,
          summonerId: p.summonerId,
          puuid: p.puuid,
          championKey: p.championId,
          role: p.role ?? ROLES[idx % 5].id,
        })),
      ]
      const res = await api.scoutLiveLobby({
        apiKey: riotSettings.apiKey,
        region: riotSettings.region,
        players: payloadPlayers,
      })
      if (res.ok && res.players.length > 0) {
        const mapped = res.players.map((p) => {
          const resolvedChamp = p.championKey ? assets.championsByKey[p.championKey] : null
          return { ...p, championId: resolvedChamp?.id ?? p.championId }
        })
        setLiveScoutPlayers(mapped)
        setScoutSource('riot-api')
        setScoutMessage(res.message ?? null)
        showToast('Scouting actualizado usando Riot API (respaldo).', 'success')
      } else {
        showToast(res.message ?? 'Error al consultar Riot API.', 'error')
      }
    } finally {
      setScoutingLoading(false)
    }
  }, [riotSettings.apiKey, riotSettings.region, lcuSession, assets.championsByKey, showToast])

  // Auto-trigger LCU Scouting whenever Champ Select or Loading/In-Game players update!
  const scoutAllyCount = lcuSession?.allies.length ?? 0
  const scoutEnemyKeySig = lcuSession?.enemies.map((e) => e.championId).join(',') ?? ''

  useEffect(() => {
    if (!isDesktop || !lcuStatus.connected) return
    const inMatch = lcuStatus.inChampSelect || lcuStatus.inGame
    if (!inMatch) {
      if (lastScoutTriggerKeyRef.current !== '') {
        const timer = setTimeout(() => {
          lastScoutTriggerKeyRef.current = ''
          setLiveScoutPlayers(null)
          setScoutSource('demo')
        }, 0)
        return () => clearTimeout(timer)
      }
      return
    }

    const triggerKey = `${lcuStatus.phase}:${scoutAllyCount}:${scoutEnemyKeySig}`
    if (triggerKey === lastScoutTriggerKeyRef.current) return

    const timer = setTimeout(() => {
      lastScoutTriggerKeyRef.current = triggerKey
      void runLcuAutoScout()
    }, 300)
    return () => clearTimeout(timer)
  }, [
    isDesktop,
    lcuStatus.connected,
    lcuStatus.inChampSelect,
    lcuStatus.inGame,
    lcuStatus.phase,
    scoutAllyCount,
    scoutEnemyKeySig,
    runLcuAutoScout,
  ])

  const currentRolePoolIds = useMemo(
    () => championPool[userRole] ?? [],
    [championPool, userRole]
  )

  const recommendations = useMemo(
    () =>
      getRecommendations(
        userRole,
        enemyDraft,
        assets.champions,
        assets.championsById,
        assets.version,
        currentRolePoolIds,
        prioritizePool
      ),
    [
      userRole,
      enemyDraft,
      assets.champions,
      assets.championsById,
      assets.version,
      currentRolePoolIds,
      prioritizePool,
    ]
  )

  const [selectedChampionId, setSelectedChampionId] = useState<string>(
    () => recommendations[0]?.champion.id ?? 'vex'
  )

  // 4. Apply live Champ Select / In-Game session updates into Draft
  const applyLiveSession = useCallback(
    (session: LcuChampSelectSession, currentAssets: DDragonAssets) => {
      const inMatch = Boolean(session.inChampSelect || session.inGame)
      if (!inMatch) {
        if (wasInMatchRef.current) {
          wasInMatchRef.current = false
          lastSyncedLocalChampRef.current = null
        }
        return
      }

      const justEntered = !wasInMatchRef.current
      wasInMatchRef.current = true

      const nextRole = session.assignedPosition ?? userRole
      if (session.assignedPosition && session.assignedPosition !== userRole) {
        setUserRole(session.assignedPosition)
      }

      const mapMembersToDraft = (members: LcuChampSelectSession['enemies']): TeamDraft => {
        const draft: TeamDraft = {
          top: null,
          jungle: null,
          mid: null,
          adc: null,
          support: null,
        }
        const unassigned: string[] = []
        for (const m of members) {
          const champ = currentAssets.championsByKey[m.championId]
          if (!champ) continue
          if (m.role && !draft[m.role]) {
            draft[m.role] = champ.id
          } else {
            unassigned.push(champ.id)
          }
        }
        for (const champId of unassigned) {
          const champ = currentAssets.championsById[champId]
          if (!champ) continue
          const slot =
            champ.roles.find((r) => !draft[r]) ?? ALL_ROLE_IDS.find((r) => !draft[r])
          if (slot) draft[slot] = champId
        }
        return draft
      }

      const nextEnemyDraft = mapMembersToDraft(session.enemies)
      setEnemyDraft(nextEnemyDraft)

      const nextAllyDraft = mapMembersToDraft(
        (session.allies ?? []).filter((a) => !a.isLocal && a.championId > 0)
      )
      setAllyTeammates(nextAllyDraft)

      const laneEnemyId = nextEnemyDraft[nextRole]
      const firstEnemyId = Object.values(nextEnemyDraft).find(Boolean) ?? null
      if (laneEnemyId) {
        setInspectedEnemyId(laneEnemyId)
      } else if (firstEnemyId) {
        setInspectedEnemyId(firstEnemyId)
      }

      if (
        session.localChampionId &&
        session.localChampionId !== lastSyncedLocalChampRef.current
      ) {
        const localChamp = currentAssets.championsByKey[session.localChampionId]
        if (localChamp) {
          lastSyncedLocalChampRef.current = session.localChampionId
          setSelectedChampionId(localChamp.id)
        }
      } else if (justEntered && !session.localChampionId) {
        const nextRecs = getRecommendations(
          nextRole,
          nextEnemyDraft,
          currentAssets.champions,
          currentAssets.championsById,
          currentAssets.version,
          championPool[nextRole] ?? [],
          prioritizePool
        )
        if (nextRecs[0]) setSelectedChampionId(nextRecs[0].champion.id)
      }

      if (justEntered) {
        setActiveTab('draft')
        showToast(
          session.inGame
            ? `Partida en curso detectada. Scouting automático por LCU activo y Overlay listo con ${overlayState.shortcut}.`
            : `Selección de campeones detectada${session.assignedPosition ? ` (${ROLE_LABELS[session.assignedPosition]})` : ''}. Sincronizando en vivo.`,
          'info'
        )
      }
    },
    [userRole, championPool, prioritizePool, overlayState.shortcut, showToast]
  )

  useEffect(() => {
    if (!lcuSession || !autoSyncEnabled) return
    const timer = setTimeout(() => {
      applyLiveSession(lcuSession, assets)
    }, 0)
    return () => clearTimeout(timer)
  }, [lcuSession, assets, autoSyncEnabled, applyLiveSession])

  const handleStartOrCycleSimulation = () => {
    setDraftLowerTab('live')
    if (!simLiveEnabled) {
      setSimLiveEnabled(true)
      setSimScenarioIndex(0)
      showToast(
        `Simulación en vivo iniciada: ${LIVE_SIMULATION_SCENARIOS[0].shortName}. También visible en el Overlay (${overlayState.shortcut}).`,
        'info'
      )
    } else {
      const nextIdx = (simScenarioIndex + 1) % LIVE_SIMULATION_SCENARIOS.length
      setSimScenarioIndex(nextIdx)
      showToast(
        `Escenario simulado: ${LIVE_SIMULATION_SCENARIOS[nextIdx].shortName}.`,
        'info'
      )
    }
  }

  const handleStopSimulation = () => {
    setSimLiveEnabled(false)
    showToast('Simulación de partida en vivo detenida.', 'info')
  }

  const handleCheckForUpdates = async () => {
    const api = window.hextechElectron
    if (!api?.checkForUpdates) return
    setUpdateBannerDismissed(false)
    const st = await api.checkForUpdates()
    setUpdaterState(st)
    if (st.message) {
      showToast(st.message, st.status === 'error' ? 'error' : 'info')
    }
  }

  const handleInstallUpdate = async () => {
    await window.hextechElectron?.installUpdate?.()
  }

  const handleToggleOverlay = async () => {
    const api = window.hextechElectron
    if (api?.toggleOverlay) {
      const nextState = await api.toggleOverlay()
      setOverlayState(nextState)
      showToast(
        nextState.visible
          ? `Overlay In-Game visible (atajo global ${nextState.shortcut} activo, modo click-through).`
          : `Overlay oculto. Pulsa ${nextState.shortcut} en cualquier momento para mostrarlo.`,
        'info'
      )
      return
    }

    // Web preview fallback
    setOverlayState((prev) => {
      const nextVisible = !prev.visible
      showToast(
        nextVisible
          ? `Vista previa del Overlay In-Game activada (pulsa ${prev.shortcut} o el botón para cerrarla).`
          : 'Vista previa del Overlay cerrada.',
        'info'
      )
      return { ...prev, visible: nextVisible }
    })
  }

  const handleTogglePoolChampion = (role: Role, championId: string) => {
    setChampionPool((prev) => {
      const next = toggleChampionInPool(prev, role, championId)
      saveChampionPool(next)
      return next
    })
  }

  const handleClearPoolRole = (role: Role) => {
    setChampionPool((prev) => {
      const next = { ...prev, [role]: [] }
      saveChampionPool(next)
      return next
    })
    showToast(`Champion Pool de ${ROLE_LABELS[role]} vaciado.`, 'info')
  }

  const handlePreviewOverlayScale = useCallback((scale: number) => {
    setOverlayState((prev) => ({ ...prev, scale }))
    if (overlayScaleTimerRef.current !== null) {
      clearTimeout(overlayScaleTimerRef.current)
    }
    overlayScaleTimerRef.current = setTimeout(() => {
      overlayScaleTimerRef.current = null
      window.hextechElectron?.setOverlayScale?.(scale).catch(() => {})
    }, 60)
  }, [])

  const handleToggleAutoAccept = async () => {
    const nextEnabled = !riotSettings.autoAcceptMatch
    const nextSettings: RiotApiSettings = {
      ...riotSettings,
      autoAcceptMatch: nextEnabled,
    }
    setRiotSettings(nextSettings)
    saveRiotSettings(nextSettings)
    await window.hextechElectron?.setAutoAccept?.(nextEnabled).catch(() => {})
    showToast(
      nextEnabled
        ? 'Auto-aceptar partida ACTIVADO (aceptará automáticamente al encontrar cola).'
        : 'Auto-aceptar partida desactivado.',
      nextEnabled ? 'success' : 'info'
    )
  }

  const handleSaveSettings = async (next: RiotApiSettings) => {
    setRiotSettings(next)
    saveRiotSettings(next)

    const api = window.hextechElectron
    if (api?.setAutoAccept) {
      api.setAutoAccept(next.autoAcceptMatch).catch(() => {})
    }
    if (api?.setAutoToggleOverlay) {
      api.setAutoToggleOverlay(next.autoToggleOverlayInGame).catch(() => {})
    }
    if (api?.setOverlayScale) {
      try {
        const scaledOverlay = await api.setOverlayScale(next.overlayScale)
        setOverlayState(scaledOverlay)
      } catch {
        // Ignore scale IPC error
      }
    } else {
      setOverlayState((prev) => ({ ...prev, scale: next.overlayScale }))
    }

    if (api?.setOverlayShortcut) {
      try {
        const updatedOverlay = await api.setOverlayShortcut(next.overlayShortcut)
        setOverlayState(updatedOverlay)
        showToast(
          updatedOverlay.shortcutRegistered
            ? `Ajustes guardados · Overlay ${updatedOverlay.shortcut} (${next.overlayScale}%).`
            : `Ajustes guardados (${next.overlayScale}%), pero el sistema no permitió registrar ${next.overlayShortcut}.`,
          updatedOverlay.shortcutRegistered ? 'success' : 'error'
        )
        return
      } catch {
        // Fallback toast below
      }
    } else {
      setOverlayState((prev) => ({
        ...prev,
        shortcut: next.overlayShortcut,
        scale: next.overlayScale,
      }))
    }

    showToast(
      `Ajustes guardados · Overlay: ${next.overlayShortcut} · ${next.overlayScale}% (${next.region}).`,
      'success'
    )
  }

  const handleToggleCompactMode = async () => {
    const next = !compactMode
    setCompactMode(next)
    if (window.hextechElectron?.setCompactMode) {
      try {
        await window.hextechElectron.setCompactMode(next)
      } catch {
        // Ignore
      }
    }
    showToast(
      next
        ? 'Modo Compacto activado (ideal como barra lateral junto al cliente de LoL).'
        : 'Vista completa restaurada.',
      'info'
    )
  }

  const handleToggleAlwaysOnTop = async () => {
    const api = window.hextechElectron
    if (!api?.setAlwaysOnTop) {
      showToast(
        'La opción «Siempre visible» funciona en la app de escritorio (Electron).',
        'info'
      )
      return
    }
    const next = !alwaysOnTop
    const applied = await api.setAlwaysOnTop(next)
    setAlwaysOnTop(applied)
    showToast(
      applied
        ? 'Ventana fijada «Siempre visible» sobre el resto de aplicaciones.'
        : 'Ventana devuelta a comportamiento normal.',
      'info'
    )
  }

  const handleChangeUserRole = (newRole: Role) => {
    setUserRole(newRole)
    const nextRecs = getRecommendations(
      newRole,
      enemyDraft,
      assets.champions,
      assets.championsById,
      assets.version,
      championPool[newRole] ?? [],
      prioritizePool
    )
    if (nextRecs[0]) setSelectedChampionId(nextRecs[0].champion.id)
    if (enemyDraft[newRole]) setInspectedEnemyId(enemyDraft[newRole])
  }

  const handleSetEnemy = (role: Role, championId: string) => {
    const nextDraft: EnemyDraft = { ...enemyDraft, [role]: championId }
    setEnemyDraft(nextDraft)
    setInspectedEnemyId(championId)

    if (selectedChampionId === championId) {
      const nextRecs = getRecommendations(
        userRole,
        nextDraft,
        assets.champions,
        assets.championsById,
        assets.version,
        currentRolePoolIds,
        prioritizePool
      )
      if (nextRecs[0]) setSelectedChampionId(nextRecs[0].champion.id)
    }
  }

  const handleRemoveEnemy = (role: Role) => {
    const removedId = enemyDraft[role]
    const nextDraft: EnemyDraft = { ...enemyDraft, [role]: null }
    setEnemyDraft(nextDraft)
    if (inspectedEnemyId === removedId) {
      const remaining = Object.values(nextDraft).find(Boolean) ?? null
      setInspectedEnemyId(remaining)
    }
  }

  const handleLoadSampleDraft = (index: number) => {
    const sample = SAMPLE_ENEMY_DRAFTS[index]
    setSampleIndex(index)
    setEnemyDraft({ ...sample.enemies })
    const laneEnemy = sample.enemies[userRole]
    setInspectedEnemyId(laneEnemy)
    const nextRecs = getRecommendations(
      userRole,
      sample.enemies,
      assets.champions,
      assets.championsById,
      assets.version,
      currentRolePoolIds,
      prioritizePool
    )
    if (nextRecs[0]) setSelectedChampionId(nextRecs[0].champion.id)
    showToast(`Draft cargado: ${sample.name}`, 'info')
  }

  const handleClearDraft = () => {
    setEnemyDraft({
      top: null,
      jungle: null,
      mid: null,
      adc: null,
      support: null,
    })
    setInspectedEnemyId(null)
  }

  const handleFillSampleAllies = () => {
    setAllyTeammates({
      top: 'ornn',
      jungle: 'vi',
      mid: 'ahri',
      adc: 'caitlyn',
      support: 'lulu',
    })
    showToast('Equipo aliado de ejemplo cargado para comparar 5v5.', 'info')
  }

  const handleRefreshLcu = async () => {
    const api = window.hextechElectron
    if (!api) {
      showToast(
        'Ejecuta HextechDraft en modo escritorio (npm run electron:start) para conectar con el cliente de LoL.',
        'info'
      )
      return
    }
    const status = await api.refreshLcu()
    setLcuStatus(status)
    showToast(
      status.connected
        ? `Conectado al cliente de LoL${status.summonerName ? ` (${status.summonerName})` : ''}.`
        : 'Cliente de LoL no encontrado todavía. Ábrelo y HextechDraft se conectará automáticamente.',
      status.connected ? 'success' : 'info'
    )
  }

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(null), 3800)
    return () => clearTimeout(timer)
  }, [toast])

  const pickedEnemyIds = Object.values(enemyDraft).filter(
    (id): id is string => Boolean(id)
  )

  const activeChampion =
    assets.championsById[selectedChampionId] ??
    recommendations[0]?.champion ??
    assets.champions[0]

  // Fetch real per-champion & role OP.GG meta (core build, boots, skills, runes, counters)
  const activeMetaKey = activeChampion?.numericKey
    ? `${assets.version}:${activeChampion.numericKey}:${userRole}`
    : ''

  useEffect(() => {
    if (!activeChampion?.numericKey || !activeMetaKey) return
    let cancelled = false
    fetchLiveChampionMeta(activeChampion.numericKey, userRole, assets.version)
      .then((meta) => {
        if (cancelled || !meta) return
        setChampionMetaEntry({ key: activeMetaKey, data: meta })
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [activeChampion?.numericKey, userRole, assets.version, activeMetaKey])

  const activeChampionMeta: ChampionLiveMeta | null =
    championMetaEntry && championMetaEntry.key === activeMetaKey
      ? championMetaEntry.data
      : null

  const fullAllyDraft: TeamDraft = useMemo(
    () => ({
      ...allyTeammates,
      [userRole]: activeChampion?.id ?? null,
    }),
    [allyTeammates, userRole, activeChampion?.id]
  )

  const laneOpponentId = enemyDraft[userRole]
  const laneOpponent = laneOpponentId
    ? assets.championsById[laneOpponentId] ?? null
    : null

  const laneStrategy = useMemo(
    () =>
      activeChampion && laneOpponent
        ? buildLaneStrategy(activeChampion, laneOpponent, activeChampionMeta)
        : null,
    [activeChampion, laneOpponent, activeChampionMeta]
  )

  const activeBuild = useMemo(
    () => buildSituationalItems(activeChampion, enemyDraft, assets, activeChampionMeta),
    [activeChampion, enemyDraft, assets, activeChampionMeta]
  )

  const effectiveLiveGame: LiveGameSnapshot | null = useMemo(() => {
    if (liveGameData && liveGameData.active) return liveGameData
    if (IS_DEV && simLiveEnabled && activeChampion) {
      return buildSimulatedLiveGame(activeChampion, simScenarioIndex, assets)
    }
    return null
  }, [liveGameData, simLiveEnabled, activeChampion, simScenarioIndex, assets])

  const liveChampion = useMemo(() => {
    if (effectiveLiveGame?.me.championId) {
      return assets.championsById[effectiveLiveGame.me.championId] ?? activeChampion
    }
    return activeChampion
  }, [effectiveLiveGame, assets.championsById, activeChampion])

  const liveBuildAdvice = useMemo(
    () =>
      effectiveLiveGame && liveChampion
        ? computeLiveNextItemAdvice(
            liveChampion,
            effectiveLiveGame,
            assets,
            liveChampion.id === activeChampion.id ? activeChampionMeta : null,
            { enemyDraft, laneOpponent }
          )
        : null,
    [
      effectiveLiveGame,
      liveChampion,
      assets,
      activeChampion.id,
      activeChampionMeta,
      enemyDraft,
      laneOpponent,
    ]
  )

  const banSuggestions = useMemo(
    () =>
      getBanSuggestions(
        userRole,
        currentRolePoolIds,
        enemyDraft,
        assets.champions,
        assets.championsById
      ),
    [userRole, currentRolePoolIds, enemyDraft, assets.champions, assets.championsById]
  )

  const teamCompAnalysis = useMemo(
    () => analyzeTeamComps(fullAllyDraft, enemyDraft, assets.championsById),
    [fullAllyDraft, enemyDraft, assets.championsById]
  )

  const skillGuide = useMemo(
    () =>
      laneStrategy?.skillGuide ??
      buildSkillGuide(activeChampion, laneOpponent, activeChampionMeta),
    [laneStrategy, activeChampion, laneOpponent, activeChampionMeta]
  )

  const firstThreeLevels = skillGuide.firstThreeLevels
  const skillMaxOrder = skillGuide.maxOrder

  // Build Overlay Data Snapshot (focused 2-block HUD + live owned items filter)
  const overlaySnapshot: OverlayDataSnapshot = useMemo(
    () => ({
      patchVersion: assets.version,
      lcuConnected: lcuStatus.connected,
      shortcut: overlayState.shortcut,
      scale: overlayState.scale,
      userRole,
      myChampion: {
        name: activeChampion.name,
        iconUrl: activeChampion.iconUrl,
        tier: activeChampion.tier,
      },
      laneOpponent: laneOpponent
        ? {
            name: laneOpponent.name,
            iconUrl: laneOpponent.iconUrl,
          }
        : null,
      strategy: laneStrategy,
      firstThreeLevels,
      skillMaxOrder,
      build: activeBuild,
      liveGame:
        effectiveLiveGame && liveBuildAdvice
          ? {
              isSimulated: effectiveLiveGame.isSimulated,
              currentGold: effectiveLiveGame.me.currentGold,
              level: effectiveLiveGame.me.level,
              gameTime: effectiveLiveGame.gameTime,
              ownedItemIds: effectiveLiveGame.me.items.map((i) => String(i.id)),
              advice: liveBuildAdvice,
            }
          : null,
    }),
    [
      assets.version,
      lcuStatus.connected,
      overlayState.shortcut,
      overlayState.scale,
      userRole,
      activeChampion,
      laneOpponent,
      laneStrategy,
      firstThreeLevels,
      skillMaxOrder,
      activeBuild,
      effectiveLiveGame,
      liveBuildAdvice,
    ]
  )

  useEffect(() => {
    window.hextechElectron?.syncOverlayData?.(overlaySnapshot)
  }, [overlaySnapshot])

  // Auto-import recommended Item Set to LoL client as soon as everyone locks in their champion
  const inActiveMatch = Boolean(lcuSession?.inChampSelect || lcuSession?.inGame)
  const allLockedIn = Boolean(lcuSession?.allLockedIn)
  const localChampKey = lcuSession?.localChampionId ?? null
  const enemySignature = Object.values(enemyDraft).filter(Boolean).sort().join(',')
  const metaTag = activeChampionMeta ? 'meta' : 'base'

  useEffect(() => {
    const api = window.hextechElectron
    if (!inActiveMatch) {
      lastAutoImportedBuildKeyRef.current = ''
      return
    }

    if (
      !isDesktop ||
      !api?.importItemSet ||
      !lcuStatus.connected ||
      !riotSettings.autoImportBuild ||
      !allLockedIn ||
      !localChampKey ||
      !activeChampion ||
      localChampKey !== activeChampion.numericKey
    ) {
      return
    }

    const importKey = `${activeChampion.id}:${userRole}:${enemySignature}:${metaTag}`
    if (lastAutoImportedBuildKeyRef.current === importKey) return

    const timer = setTimeout(() => {
      if (lastAutoImportedBuildKeyRef.current === importKey) return
      const payload = buildLcuItemSetPayload(activeChampion, activeBuild)
      api
        .importItemSet(payload)
        .then((res) => {
          if (res.ok) {
            lastAutoImportedBuildKeyRef.current = importKey
            showToast(
              `¡Todos los campeones fijados! Build recomendada de ${activeChampion.name} importada automáticamente a LoL.`,
              'success'
            )
          }
        })
        .catch(() => {})
    }, 650)

    return () => clearTimeout(timer)
  }, [
    isDesktop,
    lcuStatus.connected,
    inActiveMatch,
    allLockedIn,
    localChampKey,
    riotSettings.autoImportBuild,
    activeChampion,
    activeBuild,
    enemySignature,
    metaTag,
    userRole,
    showToast,
  ])

  const totalPoolCount = Object.values(championPool).reduce(
    (acc, list) => acc + list.length,
    0
  )

  const isLiveMatchBanner = Boolean(
    lcuStatus.connected && (lcuStatus.inChampSelect || lcuStatus.inGame)
  )

  return (
    <div className="min-h-screen text-slate-100">
      {/* Top Gaming Navbar */}
      <header className="sticky top-0 z-30 border-b border-slate-800/90 bg-[#0b111e]/92 backdrop-blur-md">
        <div
          className={`mx-auto flex flex-wrap items-center justify-between gap-2 transition-all ${
            compactMode
              ? 'max-w-[480px] px-3 py-2'
              : 'max-w-[1440px] px-4 py-2 sm:px-5'
          }`}
        >
          {/* Brand with Official HextechDraft Logo */}
          <div className="flex items-center gap-2.5">
            <img
              src="./logo.png"
              alt="HextechDraft"
              className="h-9 w-9 shrink-0 rounded-xl border border-[#c8aa6e]/60 object-cover shadow-md shadow-[#c8aa6e]/15"
            />
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-display text-lg font-bold tracking-wider text-[#f0e6d2]">
                  HEXTECH<span className="text-[#0ac8b9]">DRAFT</span>
                </span>
                {!compactMode && (
                  <span className="rounded border border-[#0ac8b9]/40 bg-[#0ac8b9]/10 px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-[#0ac8b9] uppercase">
                    {isDesktop ? `v${updaterState.currentVersion} · LCU` : 'Web · Data Dragon'}
                  </span>
                )}
              </div>
              {!compactMode && (
                <p className="text-[11px] text-slate-400">
                  Asistente de Selección de Campeones · League of Legends
                </p>
              )}
            </div>
          </div>

          {/* Main Navigation Tabs */}
          <nav
            role="tablist"
            className="flex items-center gap-1 rounded-xl border border-slate-800 bg-[#0f1729] p-1"
          >
            <button
              role="tab"
              aria-selected={activeTab === 'draft'}
              onClick={() => setActiveTab('draft')}
              className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold transition ${
                activeTab === 'draft'
                  ? 'bg-[#0ac8b9]/15 text-[#0ac8b9] shadow-sm'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              <Swords className="h-3.5 w-3.5" />
              Draft
            </button>
            <button
              role="tab"
              aria-selected={activeTab === 'tierlist'}
              onClick={() => setActiveTab('tierlist')}
              className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold transition ${
                activeTab === 'tierlist'
                  ? 'bg-[#c8aa6e]/15 text-[#f0e6d2] shadow-sm'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              <TrendingUp className="h-3.5 w-3.5" />
              Tier List
            </button>
            <button
              role="tab"
              aria-selected={activeTab === 'scouting'}
              onClick={() => setActiveTab('scouting')}
              className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold transition ${
                activeTab === 'scouting'
                  ? 'bg-emerald-500/15 text-emerald-300 shadow-sm'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              <Radar className="h-3.5 w-3.5" />
              {compactMode ? 'Scouting' : 'Scouting / Partida'}
            </button>
          </nav>

          {/* Right Controls & Status Cluster */}
          <div className="flex flex-wrap items-center gap-1.5">
            {/* Quick Auto-Accept Match Toggle Pill */}
            <button
              onClick={handleToggleAutoAccept}
              className={`flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-[11px] font-semibold transition ${
                riotSettings.autoAcceptMatch
                  ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/20'
                  : 'border-slate-700/80 bg-[#0f1729] text-slate-400 hover:border-slate-600 hover:text-slate-200'
              }`}
              title={
                riotSettings.autoAcceptMatch
                  ? 'Auto-aceptar partida ACTIVADO. Clic para desactivar.'
                  : 'Auto-aceptar partida desactivado. Clic para activar.'
              }
            >
              <Zap
                className={`h-3.5 w-3.5 ${
                  riotSettings.autoAcceptMatch
                    ? 'fill-emerald-400 text-emerald-300'
                    : 'text-slate-500'
                }`}
              />
              <span>{compactMode ? 'Auto' : 'Auto-Aceptar'}</span>
            </button>

            {/* In-Game Overlay (Alt+M) Preview / Toggle Button */}
            <button
              onClick={handleToggleOverlay}
              className={`flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-[11px] font-semibold transition ${
                overlayState.visible
                  ? 'border-[#0ac8b9] bg-[#0ac8b9]/20 text-[#f0e6d2] shadow-sm shadow-[#0ac8b9]/20'
                  : 'border-slate-700/80 bg-[#0f1729] text-slate-300 hover:border-[#0ac8b9]/60 hover:text-[#0ac8b9]'
              }`}
              title={
                isDesktop
                  ? overlayState.shortcutRegistered
                    ? `Overlay In-Game (atajo global ${overlayState.shortcut} activo). Clic para mostrar/ocultar vista previa.`
                    : `Overlay In-Game (no se pudo registrar el atajo ${overlayState.shortcut}). Clic para mostrar/ocultar.`
                  : `Previsualizar Overlay In-Game (también puedes pulsar ${overlayState.shortcut} en esta pestaña)`
              }
            >
              <Layers
                className={`h-3.5 w-3.5 ${
                  overlayState.visible ? 'text-[#0ac8b9]' : 'text-cyan-400'
                }`}
              />
              <span>{overlayState.visible ? 'Overlay ON' : 'Overlay'}</span>
              <kbd className="rounded border border-slate-700 bg-slate-900/90 px-1 py-0.2 font-mono text-[9px] font-bold text-[#0ac8b9]">
                {overlayState.shortcut}
              </kbd>
            </button>

            {/* My Champion Pool Button */}
            <button
              onClick={() => setPoolModalOpen(true)}
              className={`flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-[11px] font-semibold transition ${
                totalPoolCount > 0
                  ? 'border-amber-400/50 bg-amber-500/12 text-amber-200 hover:bg-amber-500/20'
                  : 'border-slate-700/80 bg-[#0f1729] text-slate-300 hover:border-amber-400/50 hover:text-amber-200'
              }`}
              title="Gestionar tus campeones favoritos por posición"
            >
              <Star
                className={`h-3.5 w-3.5 ${
                  totalPoolCount > 0
                    ? 'fill-amber-300 text-amber-300'
                    : 'text-amber-300'
                }`}
              />
              <span>Mi Pool</span>
              {totalPoolCount > 0 && (
                <span className="rounded bg-amber-500/20 px-1 py-0.2 text-[10px] font-bold">
                  {totalPoolCount}
                </span>
              )}
            </button>

            {/* Compact Mode Toggle */}
            <button
              onClick={handleToggleCompactMode}
              className={`flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-[11px] font-semibold transition ${
                compactMode
                  ? 'border-[#0ac8b9]/60 bg-[#0ac8b9]/15 text-[#0ac8b9]'
                  : 'border-slate-700/80 bg-[#0f1729] text-slate-300 hover:border-[#0ac8b9]/50 hover:text-[#0ac8b9]'
              }`}
              title={
                compactMode
                  ? 'Volver a la vista ancha completa'
                  : 'Activar Modo Compacto para colocar la ventana al lado del cliente de LoL'
              }
            >
              {compactMode ? (
                <>
                  <Maximize2 className="h-3.5 w-3.5" />
                  <span>Expandir</span>
                </>
              ) : (
                <>
                  <PanelRightClose className="h-3.5 w-3.5" />
                  <span>Compacto</span>
                </>
              )}
            </button>

            {/* Always on Top Toggle */}
            <button
              onClick={handleToggleAlwaysOnTop}
              className={`flex items-center gap-1 rounded-xl border px-2 py-1.5 text-[11px] font-semibold transition ${
                alwaysOnTop
                  ? 'border-[#c8aa6e]/70 bg-[#c8aa6e]/15 text-[#f0e6d2]'
                  : 'border-slate-700/80 bg-[#0f1729] text-slate-400 hover:border-slate-600 hover:text-slate-200'
              }`}
              title={
                isDesktop
                  ? alwaysOnTop
                    ? 'Desactivar ventana siempre visible'
                    : 'Fijar ventana siempre visible encima de League of Legends'
                  : 'Siempre visible (disponible en Electron)'
              }
              aria-label="Siempre visible"
            >
              {alwaysOnTop ? (
                <Pin className="h-3.5 w-3.5 text-[#c8aa6e]" />
              ) : (
                <PinOff className="h-3.5 w-3.5" />
              )}
            </button>

            {/* Settings Button */}
            <button
              onClick={() => setSettingsModalOpen(true)}
              className={`flex items-center gap-1 rounded-xl border px-2 py-1.5 text-[11px] font-semibold transition ${
                riotSettings.apiKey
                  ? 'border-emerald-500/45 bg-emerald-500/12 text-emerald-300 hover:bg-emerald-500/20'
                  : 'border-slate-700/80 bg-[#0f1729] text-slate-400 hover:border-slate-600 hover:text-slate-200'
              }`}
              title="Ajustes (Atajo del Overlay, Región y Riot API Key opcional)"
              aria-label="Ajustes"
            >
              <Settings className="h-3.5 w-3.5" />
            </button>

            {/* Discrete Help (?) Button */}
            <button
              onClick={() => setOnboardingOpen(true)}
              className="flex items-center gap-1 rounded-xl border border-slate-700/80 bg-[#0f1729] px-2 py-1.5 text-[11px] font-semibold text-slate-400 transition hover:border-[#c8aa6e]/60 hover:text-[#f0e6d2]"
              title="Ayuda — Abrir guía rápida de HextechDraft"
              aria-label="Ayuda"
            >
              <HelpCircle className="h-3.5 w-3.5" />
            </button>

            {/* LCU Client Status Pill */}
            <button
              onClick={handleRefreshLcu}
              className={`flex items-center gap-2 rounded-xl border px-2.5 py-1.5 text-[11px] font-semibold transition ${
                lcuStatus.connected
                  ? 'border-emerald-500/45 bg-emerald-500/12 text-emerald-300 hover:bg-emerald-500/20'
                  : 'border-slate-700/80 bg-[#0f1729] text-slate-400 hover:border-slate-600 hover:text-slate-200'
              }`}
              title={
                lcuStatus.connected
                  ? `Conectado a LCU en puerto ${lcuStatus.port}${lcuStatus.summonerName ? ` · Invocador: ${lcuStatus.summonerName}` : ''} · Fase: ${lcuStatus.phase}. Clic para refrescar.`
                  : isDesktop
                    ? 'Buscando LeagueClientUx.exe / lockfile automáticamente cada 3s. Clic para comprobar ahora.'
                    : 'Modo navegador web. Abre la app de escritorio con Electron para conectar con el cliente de LoL.'
              }
            >
              {lcuStatus.connected ? (
                <>
                  <span className="relative flex h-2 w-2">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
                  </span>
                  <span>{compactMode ? 'LoL OK' : 'Cliente LoL conectado'}</span>
                  {lcuStatus.inChampSelect && (
                    <span className="rounded bg-[#0ac8b9]/20 px-1.5 py-0.2 text-[10px] font-bold text-[#0ac8b9]">
                      En vivo
                    </span>
                  )}
                  {lcuStatus.inGame && !lcuStatus.inChampSelect && (
                    <span className="rounded bg-emerald-500/25 px-1.5 py-0.2 text-[10px] font-bold text-emerald-200">
                      En partida
                    </span>
                  )}
                </>
              ) : (
                <>
                  <span className="h-2 w-2 rounded-full bg-slate-500" />
                  <span>
                    {compactMode
                      ? 'Esperando LoL'
                      : 'Esperando cliente de LoL / Modo Manual'}
                  </span>
                </>
              )}
            </button>

            {/* Live Riot Data Dragon Patch Pill */}
            <div
              className="flex items-center gap-1.5 rounded-xl border border-slate-800 bg-[#0f1729] px-2.5 py-1.5 text-[11px]"
              title={
                ddragonError
                  ? `Usando datos locales de respaldo: ${ddragonError}`
                  : `Conectado a Riot Data Dragon v${assets.version} (${assets.champions.length} campeones)`
              }
            >
              {loadingDDragon ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[#0ac8b9]" />
                  <span className="font-semibold text-slate-300">Data Dragon...</span>
                </>
              ) : assets.isLive ? (
                <>
                  <span className="tabular-nums font-bold text-[#f0e6d2]">
                    {compactMode ? `v${assets.version}` : `Parche ${assets.version}`}
                  </span>
                  {!compactMode && (
                    <>
                      <span className="text-slate-600">|</span>
                      <span className="flex items-center gap-1 text-slate-300">
                        <Database className="h-3 w-3 text-[#0ac8b9]" />
                        <strong className="tabular-nums text-[#0ac8b9]">
                          {assets.champions.length}
                        </strong>
                      </span>
                      {tierMetaLive && (
                        <>
                          <span className="text-slate-600">|</span>
                          <span className="font-bold text-emerald-300">Meta Real</span>
                        </>
                      )}
                    </>
                  )}
                </>
              ) : (
                <>
                  <WifiOff className="h-3.5 w-3.5 text-amber-400" />
                  <span className="font-semibold text-amber-300">v{assets.version}</span>
                </>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main
        className={`mx-auto transition-all ${
          compactMode
            ? 'max-w-[480px] space-y-3 px-3 py-3'
            : 'max-w-[1440px] space-y-3 px-4 py-3 sm:px-5'
        }`}
      >
        {/* Discrete Auto-Update Notification Banner */}
        <UpdateBanner
          updaterState={updaterState}
          dismissed={updateBannerDismissed}
          onInstall={handleInstallUpdate}
          onDismiss={() => setUpdateBannerDismissed(true)}
        />

        {/* Live Match / Champ Select Banner */}
        {isLiveMatchBanner && (
          <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-[#0ac8b9]/45 bg-gradient-to-r from-[#0ac8b9]/15 via-[#112238] to-[#0f1a2d] px-3.5 py-2.5 text-xs">
            <div className="flex items-center gap-2">
              <Radio className="h-4 w-4 shrink-0 animate-pulse text-[#0ac8b9]" />
              <span className="font-bold text-[#f0e6d2]">
                {lcuStatus.inGame ? 'Partida en curso (LCU)' : 'Champ Select en vivo'}
              </span>
              {!compactMode && (
                <span className="text-slate-300">
                  {autoSyncEnabled
                    ? `Sincronización automática + Scouting LCU activos. Pulsa ${overlayState.shortcut} para mostrar el Overlay sobre el juego.`
                    : 'Sincronización automática en pausa (modo manual).'}
                </span>
              )}
            </div>
            <button
              onClick={() => setAutoSyncEnabled((v) => !v)}
              className="flex items-center gap-1.5 rounded-lg border border-[#0ac8b9]/40 bg-[#0b1525] px-2.5 py-1 text-[11px] font-semibold text-[#0ac8b9] transition hover:bg-[#0ac8b9]/15"
            >
              {autoSyncEnabled ? (
                <>
                  <Pause className="h-3 w-3" />
                  Pausar sync
                </>
              ) : (
                <>
                  <Play className="h-3 w-3" />
                  Reanudar sync
                </>
              )}
            </button>
          </div>
        )}

        {activeTab === 'draft' ? (
          <>
            <EnemyDraftBar
              userRole={userRole}
              onChangeUserRole={handleChangeUserRole}
              enemyDraft={enemyDraft}
              championsById={assets.championsById}
              inspectedEnemyId={inspectedEnemyId}
              compactMode={compactMode}
              onInspectEnemy={setInspectedEnemyId}
              onOpenSlotPicker={(role) => setPickerMode({ type: 'enemy', role })}
              onRemoveEnemy={handleRemoveEnemy}
              onLoadSampleDraft={handleLoadSampleDraft}
              onClearDraft={handleClearDraft}
              sampleIndex={sampleIndex}
            />

            <BanSuggestionsBar
              userRole={userRole}
              bans={banSuggestions}
              hasPoolForRole={currentRolePoolIds.length > 0}
              compactMode={compactMode}
              onInspectBan={(champId) => {
                setInspectedEnemyId(champId)
                showToast(
                  `Mostrando counters de ${assets.championsById[champId]?.name ?? champId}.`,
                  'info'
                )
              }}
            />

            {compactMode ? (
              <div className="space-y-3.5">
                <LaneStrategyCard
                  myChampion={activeChampion}
                  laneOpponent={laneOpponent}
                  userRole={userRole}
                  strategy={laneStrategy}
                  liveMeta={activeChampionMeta}
                  compactMode
                />

                <RunesPanel
                  champion={activeChampion}
                  assets={assets}
                  liveMeta={activeChampionMeta}
                  lcuConnected={lcuStatus.connected}
                  isDesktop={isDesktop}
                  recommendedVariantId={
                    laneStrategy?.recommendedRuneVariantId ?? 'standard'
                  }
                  laneOpponentName={laneOpponent?.name ?? null}
                  compactMode
                  onOpenChampionChanger={() => setPickerMode({ type: 'self' })}
                  onNotify={showToast}
                />

                <LiveBuildAdvisorCard
                  myChampion={liveChampion}
                  liveGame={effectiveLiveGame}
                  advice={liveBuildAdvice}
                  simScenarioIndex={simScenarioIndex}
                  compactMode
                  onStartOrCycleSimulation={handleStartOrCycleSimulation}
                  onStopSimulation={handleStopSimulation}
                />

                <BuildsPanel
                  champion={activeChampion}
                  enemyDraft={enemyDraft}
                  assets={assets}
                  liveMeta={activeChampionMeta}
                  lcuConnected={lcuStatus.connected}
                  isDesktop={isDesktop}
                  compactMode
                  onNotify={showToast}
                />

                <TeamCompPanel
                  allyDraft={fullAllyDraft}
                  userRole={userRole}
                  championsById={assets.championsById}
                  analysis={teamCompAnalysis}
                  compactMode
                  onOpenAllyPicker={(role) => setPickerMode({ type: 'ally', role })}
                  onRemoveAlly={(role) =>
                    setAllyTeammates((prev) => ({ ...prev, [role]: null }))
                  }
                  onFillSampleAllies={handleFillSampleAllies}
                />

                <RecommendationsPanel
                  userRole={userRole}
                  recommendations={recommendations}
                  runesById={assets.runesById}
                  selectedChampionId={activeChampion.id}
                  compactMode
                  poolCountForRole={currentRolePoolIds.length}
                  prioritizePool={prioritizePool}
                  onTogglePrioritizePool={() => setPrioritizePool((v) => !v)}
                  onOpenPoolModal={() => setPoolModalOpen(true)}
                  onSelectChampion={setSelectedChampionId}
                  pickedEnemyCount={pickedEnemyIds.length}
                />

                <EnemyCountersPanel
                  inspectedEnemyId={inspectedEnemyId}
                  selectedChampionId={activeChampion.id}
                  championsById={assets.championsById}
                  compactMode
                  onInspectEnemy={setInspectedEnemyId}
                  onSelectCounterAsPick={(champId) => {
                    setSelectedChampionId(champId)
                    showToast(
                      `Runas cargadas para ${assets.championsById[champId]?.name ?? champId}.`,
                      'info'
                    )
                  }}
                />
              </div>
            ) : (
              <div className="grid grid-cols-1 items-start gap-3 xl:grid-cols-12">
                {/* Left / Center Bento Area */}
                <div className="space-y-3 xl:col-span-8">
                  {/* Row 1: Top Picks + Counters side by side */}
                  <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                    <RecommendationsPanel
                      userRole={userRole}
                      recommendations={recommendations}
                      runesById={assets.runesById}
                      selectedChampionId={activeChampion.id}
                      poolCountForRole={currentRolePoolIds.length}
                      prioritizePool={prioritizePool}
                      onTogglePrioritizePool={() => setPrioritizePool((v) => !v)}
                      onOpenPoolModal={() => setPoolModalOpen(true)}
                      onSelectChampion={setSelectedChampionId}
                      pickedEnemyCount={pickedEnemyIds.length}
                    />

                    <EnemyCountersPanel
                      inspectedEnemyId={inspectedEnemyId}
                      selectedChampionId={activeChampion.id}
                      championsById={assets.championsById}
                      onInspectEnemy={setInspectedEnemyId}
                      onSelectCounterAsPick={(champId) => {
                        setSelectedChampionId(champId)
                        showToast(
                          `Runas cargadas para ${assets.championsById[champId]?.name ?? champId}.`,
                          'info'
                        )
                      }}
                    />
                  </div>

                  {/* Row 2: Compact Tactical Sub-Tabbed Panel */}
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800/90 bg-[#0d1424]/95 p-1">
                      <div
                        role="tablist"
                        aria-label="Panel táctico inferior"
                        className="flex flex-wrap items-center gap-1"
                      >
                        <button
                          role="tab"
                          aria-selected={draftLowerTab === 'plan-build'}
                          onClick={() => setDraftLowerTab('plan-build')}
                          className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                            draftLowerTab === 'plan-build'
                              ? 'border border-[#c8aa6e]/50 bg-[#c8aa6e]/15 text-[#f0e6d2]'
                              : 'border border-transparent text-slate-400 hover:bg-slate-800/60 hover:text-slate-200'
                          }`}
                        >
                          <BookOpen className="h-3.5 w-3.5 text-[#c8aa6e]" />
                          <span>Plan y Build</span>
                        </button>

                        <button
                          role="tab"
                          aria-selected={draftLowerTab === 'live'}
                          onClick={() => setDraftLowerTab('live')}
                          className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                            draftLowerTab === 'live'
                              ? 'border border-emerald-400/50 bg-emerald-500/15 text-emerald-200'
                              : effectiveLiveGame
                                ? 'border border-emerald-500/35 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'
                                : 'border border-transparent text-slate-400 hover:bg-slate-800/60 hover:text-slate-200'
                          }`}
                        >
                          {effectiveLiveGame ? (
                            <span className="relative flex h-2 w-2">
                              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
                            </span>
                          ) : (
                            <Activity className="h-3.5 w-3.5 text-emerald-400" />
                          )}
                          <span>Asesor En Vivo</span>
                        </button>

                        <button
                          role="tab"
                          aria-selected={draftLowerTab === 'comp'}
                          onClick={() => setDraftLowerTab('comp')}
                          className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                            draftLowerTab === 'comp'
                              ? 'border border-[#0ac8b9]/50 bg-[#0ac8b9]/15 text-[#7cece2]'
                              : 'border border-transparent text-slate-400 hover:bg-slate-800/60 hover:text-slate-200'
                          }`}
                        >
                          <Users className="h-3.5 w-3.5 text-[#0ac8b9]" />
                          <span>Comp 5v5</span>
                          {teamCompAnalysis.alerts.length > 0 && (
                            <span className="rounded-full bg-amber-500/25 px-1.5 py-0.2 text-[10px] font-bold text-amber-300">
                              {teamCompAnalysis.alerts.length}
                            </span>
                          )}
                        </button>
                      </div>

                      {IS_DEV && (
                        <div className="flex items-center gap-1.5 pr-1">
                          {effectiveLiveGame ? (
                            <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-2 py-1 text-[10px] font-bold text-emerald-300">
                              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                              {effectiveLiveGame.isSimulated ? 'Simulación activa' : 'En vivo'}
                            </span>
                          ) : (
                            <button
                              onClick={handleStartOrCycleSimulation}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-700/80 bg-[#11192a] px-2.5 py-1 text-[10px] font-semibold text-slate-300 transition hover:border-emerald-400/50 hover:text-emerald-300"
                            >
                              <Play className="h-3 w-3" />
                              <span>Simular partida en vivo</span>
                            </button>
                          )}
                        </div>
                      )}
                    </div>

                    {draftLowerTab === 'plan-build' ? (
                      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                        <LaneStrategyCard
                          myChampion={activeChampion}
                          laneOpponent={laneOpponent}
                          userRole={userRole}
                          strategy={laneStrategy}
                          liveMeta={activeChampionMeta}
                        />

                        <BuildsPanel
                          champion={activeChampion}
                          enemyDraft={enemyDraft}
                          assets={assets}
                          liveMeta={activeChampionMeta}
                          lcuConnected={lcuStatus.connected}
                          isDesktop={isDesktop}
                          onNotify={showToast}
                        />
                      </div>
                    ) : draftLowerTab === 'live' ? (
                      <LiveBuildAdvisorCard
                        myChampion={liveChampion}
                        liveGame={effectiveLiveGame}
                        advice={liveBuildAdvice}
                        simScenarioIndex={simScenarioIndex}
                        onStartOrCycleSimulation={handleStartOrCycleSimulation}
                        onStopSimulation={handleStopSimulation}
                      />
                    ) : (
                      <TeamCompPanel
                        allyDraft={fullAllyDraft}
                        userRole={userRole}
                        championsById={assets.championsById}
                        analysis={teamCompAnalysis}
                        onOpenAllyPicker={(role) => setPickerMode({ type: 'ally', role })}
                        onRemoveAlly={(role) =>
                          setAllyTeammates((prev) => ({ ...prev, [role]: null }))
                        }
                        onFillSampleAllies={handleFillSampleAllies}
                      />
                    )}
                  </div>
                </div>

                {/* Right Sticky Runes Column */}
                <div className="xl:col-span-4">
                  <RunesPanel
                    champion={activeChampion}
                    assets={assets}
                    liveMeta={activeChampionMeta}
                    lcuConnected={lcuStatus.connected}
                    isDesktop={isDesktop}
                    recommendedVariantId={
                      laneStrategy?.recommendedRuneVariantId ?? 'standard'
                    }
                    laneOpponentName={laneOpponent?.name ?? null}
                    onOpenChampionChanger={() => setPickerMode({ type: 'self' })}
                    onNotify={showToast}
                  />
                </div>
              </div>
            )}
          </>
        ) : activeTab === 'tierlist' ? (
          <Suspense
            fallback={
              <div className="flex items-center justify-center py-16 text-xs text-slate-400">
                <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#0ac8b9]" />
                Cargando Tier List...
              </div>
            }
          >
            <TierListView
              champions={assets.champions}
              championsById={assets.championsById}
              patchVersion={assets.version}
              onOpenInDraft={(championId, role) => {
                setUserRole(role)
                setSelectedChampionId(championId)
                setActiveTab('draft')
                showToast(
                  `${assets.championsById[championId]?.name} cargado en ${ROLE_LABELS[role]} con sus runas óptimas.`,
                  'info'
                )
              }}
            />
          </Suspense>
        ) : (
          <div className="space-y-4">
            <LiveBuildAdvisorCard
              myChampion={liveChampion}
              liveGame={effectiveLiveGame}
              advice={liveBuildAdvice}
              simScenarioIndex={simScenarioIndex}
              compactMode={compactMode}
              onStartOrCycleSimulation={handleStartOrCycleSimulation}
              onStopSimulation={handleStopSimulation}
            />

            <Suspense
              fallback={
                <div className="flex items-center justify-center py-16 text-xs text-slate-400">
                  <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#0ac8b9]" />
                  Cargando Scouting...
                </div>
              }
            >
              <ScoutingView
                allyDraft={fullAllyDraft}
                enemyDraft={enemyDraft}
                championsById={assets.championsById}
                lcuStatus={lcuStatus}
                riotSettings={riotSettings}
                livePlayers={liveScoutPlayers}
                scoutSource={scoutSource}
                scoutMessage={scoutMessage}
                scoutingLoading={scoutingLoading}
                compactMode={compactMode}
                onRefreshLcuScout={runLcuAutoScout}
                onRunRiotApiFallback={runRiotApiBackupScout}
                onOpenSettings={() => setSettingsModalOpen(true)}
              />
            </Suspense>
          </div>
        )}
      </main>

      {/* Web-mode Floating Overlay HUD Preview (in Electron, this renders in its own transparent click-through BrowserWindow!) */}
      {!isDesktop && overlayState.visible && (
        <div
          className="fixed top-28 right-5 z-40 origin-top-right"
          style={{ transform: `scale(${overlayState.scale / 100})` }}
        >
          <div className="relative">
            <button
              onClick={() =>
                setOverlayState((prev) => ({ ...prev, visible: false }))
              }
              className="absolute -top-2.5 -right-2.5 z-10 flex h-6 w-6 items-center justify-center rounded-full border border-slate-700 bg-[#0d1527] text-slate-300 shadow-lg transition hover:border-rose-400 hover:text-rose-300"
              title="Cerrar vista previa del Overlay"
              aria-label="Cerrar vista previa del Overlay"
            >
              <X className="h-3.5 w-3.5" />
            </button>
            <OverlayHud data={overlaySnapshot} shortcut={overlayState.shortcut} />
          </div>
        </div>
      )}

      {/* Champion Picker Modal */}
      <Suspense fallback={null}>
        {pickerMode !== null && (
          <ChampionPickerModal
            key={
              pickerMode.type === 'self'
                ? 'self'
                : `${pickerMode.type}-${pickerMode.role}`
            }
            isOpen
            title={
              pickerMode.type === 'enemy'
                ? `Seleccionar Enemigo · ${ROLE_LABELS[pickerMode.role]}`
                : pickerMode.type === 'ally'
                  ? `Seleccionar Aliado · ${ROLE_LABELS[pickerMode.role]}`
                  : 'Elegir Tu Campeón'
            }
            subtitle={
              pickerMode.type === 'enemy'
                ? 'El recomendador, la build situacional y los counters se actualizarán al instante.'
                : pickerMode.type === 'ally'
                  ? 'Actualiza el análisis de composición 5v5 (AD/AP, CC y Frontline).'
                  : 'Carga su plan de línea, build situacional y páginas de runas.'
            }
            champions={assets.champions}
            defaultRole={pickerMode.type === 'self' ? userRole : pickerMode.role}
            disabledChampionIds={
              pickerMode.type === 'enemy'
                ? pickedEnemyIds.filter((id) => id !== enemyDraft[pickerMode.role])
                : pickerMode.type === 'ally'
                  ? Object.values(fullAllyDraft).filter(
                      (id): id is string =>
                        Boolean(id) && id !== fullAllyDraft[pickerMode.role]
                    )
                  : pickedEnemyIds
            }
            onSelect={(championId) => {
              if (pickerMode.type === 'enemy') {
                handleSetEnemy(pickerMode.role, championId)
              } else if (pickerMode.type === 'ally') {
                setAllyTeammates((prev) => ({ ...prev, [pickerMode.role]: championId }))
              } else {
                setSelectedChampionId(championId)
              }
            }}
            onClose={() => setPickerMode(null)}
          />
        )}

        {/* My Champion Pool Modal */}
        {poolModalOpen && (
          <ChampionPoolModal
            key={`pool-${userRole}`}
            isOpen
            initialRole={userRole}
            pool={championPool}
            champions={assets.champions}
            championsById={assets.championsById}
            onToggleChampion={handleTogglePoolChampion}
            onClearRole={handleClearPoolRole}
            onClose={() => setPoolModalOpen(false)}
          />
        )}

        {/* Settings Modal */}
        {settingsModalOpen && (
          <SettingsModal
            key={`settings-${riotSettings.region}-${riotSettings.overlayShortcut}-${riotSettings.overlayScale}-${riotSettings.autoAcceptMatch}-${riotSettings.autoImportBuild}-${riotSettings.autoToggleOverlayInGame}`}
            isOpen
            settings={riotSettings}
            updaterState={updaterState}
            isDesktop={isDesktop}
            onCheckUpdates={handleCheckForUpdates}
            onInstallUpdate={handleInstallUpdate}
            onPreviewOverlayScale={handlePreviewOverlayScale}
            onSave={handleSaveSettings}
            onClose={() => setSettingsModalOpen(false)}
          />
        )}

        {/* Welcome Onboarding Modal */}
        {onboardingOpen && (
          <OnboardingModal
            isOpen
            overlayShortcut={overlayState.shortcut}
            onClose={() => {
              markOnboardingSeen()
              setOnboardingOpen(false)
            }}
          />
        )}
      </Suspense>

      {/* Toast Notification */}
      {toast && (
        <div
          role={toast.variant === 'error' ? 'alert' : 'status'}
          aria-live="polite"
          className={`fixed right-5 bottom-5 z-50 flex max-w-md items-center gap-2.5 rounded-xl border px-4 py-3 text-xs font-semibold shadow-2xl shadow-black/70 backdrop-blur-md ${
            toast.variant === 'error'
              ? 'border-rose-500/50 bg-[#23101a]/95 text-rose-100'
              : toast.variant === 'success'
                ? 'border-emerald-400/50 bg-[#0c1f1c]/95 text-emerald-100'
                : 'border-[#0ac8b9]/50 bg-[#0e192b]/95 text-slate-100'
          }`}
        >
          {toast.variant === 'error' ? (
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
          ) : (
            <CheckCircle2
              className={`h-4 w-4 shrink-0 ${
                toast.variant === 'success' ? 'text-emerald-400' : 'text-[#0ac8b9]'
              }`}
            />
          )}
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  )
}

export default App
