export type Role = 'top' | 'jungle' | 'mid' | 'adc' | 'support'

export type Tier = 'S+' | 'S' | 'A' | 'B'

export type DamageType = 'AD' | 'AP' | 'Híbrido' | 'Tanque'

export type PlaystyleTag =
  | 'dash'
  | 'assassin'
  | 'tank'
  | 'bruiser'
  | 'mage'
  | 'hypercarry'
  | 'poke'
  | 'engage'
  | 'enchanter'
  | 'anti-dash'
  | 'anti-ad'
  | 'anti-ap'
  | 'anti-tank'
  | 'anti-assassin'
  | 'scaling'
  | 'early-game'
  | 'healing'
  | 'cc-heavy'
  | 'splitpush'

export type RuneTreeId = 'precision' | 'domination' | 'sorcery' | 'resolve' | 'inspiration'

export type StatShardId =
  | 'adaptive'
  | 'attack_speed'
  | 'ability_haste'
  | 'move_speed'
  | 'health_scaling'
  | 'health_flat'
  | 'tenacity'

export interface StatShardMeta {
  id: StatShardId
  perkId: number
  name: string
  iconPath: string
}

export interface RunePage {
  primaryTree: RuneTreeId
  keystoneId: number
  keystone: string
  keystoneDesc: string
  primaryRuneIds: [number, number, number]
  primaryRunes: [string, string, string]
  secondaryTree: RuneTreeId
  secondaryRuneIds: [number, number]
  secondaryRunes: [string, string]
  shardIds: [StatShardId, StatShardId, StatShardId]
  shards: [string, string, string]
  summonerSpellIds: [string, string]
  summonerSpells: [string, string]
  skillOrder: string
  playstyleNote: string
}

export interface CounterInfo {
  championId: string
  winRate: number
  delta: number
  difficulty: 'Fácil' | 'Media' | 'Alta'
  reason: string
}

export interface Champion {
  id: string
  numericKey: number
  name: string
  title: string
  ddragonKey: string
  iconUrl: string
  riotTags: string[]
  roles: Role[]
  primaryRole: Role
  tier: Tier
  winRate: number
  pickRate: number
  banRate: number
  damageType: DamageType
  difficulty: 'Baja' | 'Media' | 'Alta'
  tags: PlaystyleTag[]
  threatLabel: string
  counters: [CounterInfo, CounterInfo, CounterInfo]
  runes: RunePage
}

export type TeamDraft = Record<Role, string | null>
export type EnemyDraft = TeamDraft
export type ChampionPool = Record<Role, string[]>

export interface Recommendation {
  champion: Champion
  score: number
  projectedWinRate: number
  inPool: boolean
  badges: string[]
  summary: string
  matchupHighlights: {
    enemyId: string
    enemyName: string
    impact: 'strong' | 'favorable' | 'synergy'
    detail: string
  }[]
}

export interface BanSuggestion {
  champion: Champion
  priority: number
  reason: string
  protectsPool: boolean
}

export interface DDragonRuneItem {
  id: number
  key: string
  icon: string
  name: string
  shortDesc: string
}

export interface DDragonRuneTree {
  id: number
  key: string
  icon: string
  name: string
  slots: { runes: DDragonRuneItem[] }[]
}

export interface DDragonSummonerSpell {
  id: string
  name: string
  description: string
  image: {
    full: string
  }
}

export interface DDragonItem {
  id: string
  name: string
  plaintext: string
  gold: number
  tags: string[]
  iconUrl: string
}

export interface LiveItemEntry {
  id: string
  name: string
  price: number
  slot: number
}

export interface LiveEnemyPlayer {
  championId: string
  championName: string
  summonerName: string
  level: number
  kills: number
  deaths: number
  assists: number
  creepScore: number
  items: LiveItemEntry[]
}

export interface LiveGameSnapshot {
  active: boolean
  isSimulated: boolean
  scenarioName?: string
  gameTime: number
  gameMode: string
  me: {
    championId: string
    championName: string
    level: number
    currentGold: number
    kills: number
    deaths: number
    assists: number
    creepScore: number
    items: LiveItemEntry[]
  }
  allies: LiveEnemyPlayer[]
  enemies: LiveEnemyPlayer[]
}

export type LiveGamePhase = 'early' | 'mid' | 'late'
export type LiveMomentumState = 'ahead' | 'even' | 'behind'

export interface LiveGameContextSummary {
  phase: LiveGamePhase
  phaseLabel: string
  laneStatus: LiveMomentumState
  laneLabel: string
  teamStatus: LiveMomentumState
  teamLabel: string
  laneOpponentName: string | null
}

export interface NextItemSuggestion {
  item: BuildItemEntry
  canAfford: boolean
  goldNeeded: number
  tag: string
  reason: string
}

export interface LiveBuildAdvice {
  primary: NextItemSuggestion
  alternative: NextItemSuggestion
  context: LiveGameContextSummary
  threats: {
    id: string
    severity: 'danger' | 'warning' | 'info'
    label: string
  }[]
  myCompletedItems: BuildItemEntry[]
}

export interface BuildItemEntry {
  id: string
  name: string
  gold: number
  iconUrl: string
  tag?: string
  reason?: string
}

export interface SituationalBuild {
  boots: BuildItemEntry
  core: BuildItemEntry[]
  situational: BuildItemEntry[]
  adaptationSummary: string
}

export interface TeamCompMetrics {
  count: number
  adPercent: number
  apPercent: number
  ccScore: number
  frontlineScore: number
  healingCount: number
  dashCount: number
}

export interface TeamCompAlert {
  id: string
  severity: 'danger' | 'warning' | 'info'
  label: string
}

export interface TeamCompAnalysis {
  allies: TeamCompMetrics
  enemies: TeamCompMetrics
  alerts: TeamCompAlert[]
}

export interface DDragonAssets {
  version: string
  isLive: boolean
  champions: Champion[]
  championsById: Record<string, Champion>
  championsByKey: Record<number, Champion>
  runeTreesByKey: Record<RuneTreeId, DDragonRuneTree>
  runesById: Record<number, DDragonRuneItem>
  summonerSpellsById: Record<string, DDragonSummonerSpell & { iconUrl: string }>
  itemsById: Record<string, DDragonItem>
}

export interface RunePageVariant {
  id: 'standard' | 'anti-tank' | 'defensive'
  label: string
  shortLabel: string
  whenToPick: string
  page: RunePage
}

export type PhaseEdge = 'Ventaja' | 'Igualado' | 'Desventaja'

export interface SkillGuide {
  firstThreeLevels: ['Q' | 'W' | 'E', 'Q' | 'W' | 'E', 'Q' | 'W' | 'E']
  maxOrder: ('R' | 'Q' | 'W' | 'E')[]
  adaptationTag: string
  reason: string
}

export interface LaneStrategy {
  verdict: 'Favorable' | 'Equilibrado' | 'Exigente'
  playstyleBadge: string
  phases: {
    early: PhaseEdge
    mid: PhaseEdge
    late: PhaseEdge
  }
  tips: string[]
  recommendedRuneVariantId: RunePageVariant['id']
  skillGuide: SkillGuide
}

export interface LcuStatus {
  connected: boolean
  inChampSelect: boolean
  inGame: boolean
  phase: string
  summonerName: string | null
  port: number | null
  source: 'lockfile' | 'process' | null
}

export interface LcuChampSelectPlayer {
  cellId: number
  summonerId: number | null
  puuid: string | null
  summonerName?: string | null
  championId: number
  role: Role | null
  locked: boolean
  isLocal?: boolean
}

export interface LcuChampSelectSession {
  inChampSelect: boolean
  inGame?: boolean
  phase?: string
  timerPhase?: string
  allLockedIn?: boolean
  assignedPosition: Role | null
  localChampionId: number | null
  allies: LcuChampSelectPlayer[]
  enemies: LcuChampSelectPlayer[]
}

export interface LcuImportRunePayload {
  name: string
  primaryStyleId: number
  subStyleId: number
  selectedPerkIds: number[]
}

export interface LcuImportItemSetPayload {
  title: string
  championKey: number
  championName: string
  blocks: {
    type: string
    items: { id: string; count: number }[]
  }[]
}

export interface LcuImportResult {
  ok: boolean
  code: string
  pageName?: string
  filePath?: string
  message: string
}

export type RiotRegion =
  | 'EUW1'
  | 'EUN1'
  | 'NA1'
  | 'LA1'
  | 'LA2'
  | 'BR1'
  | 'KR'
  | 'TR1'
  | 'OC1'
  | 'JP1'

export type OverlayShortcut = 'F8' | 'Insert' | 'F9' | 'Ctrl+Shift+H'

export interface RiotApiSettings {
  apiKey: string
  region: RiotRegion
  overlayShortcut: OverlayShortcut
  overlayScale: number
  autoAcceptMatch: boolean
  autoImportBuild: boolean
  autoToggleOverlayInGame: boolean
}

export type ScoutBadgeType = 'otp' | 'winstreak' | 'tilted' | 'autofill' | 'high_wr'

export interface ScoutPlayerReport {
  side: 'ally' | 'enemy'
  summonerName: string
  role: Role
  championId: string | null
  championKey?: number
  rank: string
  winRate: number
  recentWinRate?: number
  gamesPlayed: number
  kda: string
  streak: number // positive = win streak, negative = loss streak
  masteryPoints: number
  badges: {
    type: ScoutBadgeType
    label: string
  }[]
}

export interface ScoutMatchResult {
  ok: boolean
  isDemo: boolean
  source?: 'lcu' | 'riot-api' | 'demo'
  message?: string
  players: ScoutPlayerReport[]
}

export interface OverlayState {
  visible: boolean
  shortcutRegistered: boolean
  shortcut: OverlayShortcut
  scale: number
}

export interface OverlayDataSnapshot {
  patchVersion: string
  lcuConnected: boolean
  shortcut?: OverlayShortcut
  scale?: number
  userRole: Role
  myChampion: {
    name: string
    iconUrl: string
    tier: Tier
  }
  laneOpponent: {
    name: string
    iconUrl: string
  } | null
  strategy: LaneStrategy | null
  firstThreeLevels: ['Q' | 'W' | 'E', 'Q' | 'W' | 'E', 'Q' | 'W' | 'E']
  skillMaxOrder: ('R' | 'Q' | 'W' | 'E')[]
  build: SituationalBuild
  liveGame?: {
    isSimulated: boolean
    currentGold: number
    level: number
    gameTime: number
    ownedItemIds: string[]
    advice: LiveBuildAdvice
  } | null
}

export interface MetaCounterEntry {
  championKey: number
  winRate: number
  delta: number
  games: number
}

export interface MetaTierRoleStats {
  role: Role
  play: number
  winRate: number
  pickRate: number
  banRate: number
  tier: Tier
  counters: MetaCounterEntry[]
}

export interface MetaTierChampionSummary {
  championKey: number
  roles: Role[]
  primaryRole: Role | null
  winRate: number
  pickRate: number
  banRate: number
  tier: Tier
  byRole: Partial<Record<Role, MetaTierRoleStats>>
}

export interface MetaTierListData {
  source: string
  patchVersion: string
  updatedAt: number
  byChampionKey: Record<number, MetaTierChampionSummary>
}

export interface MetaRuneOption {
  primaryTree: RuneTreeId
  keystoneId: number
  primaryRuneIds: [number, number, number]
  secondaryTree: RuneTreeId
  secondaryRuneIds: [number, number]
  shardIds: [StatShardId, StatShardId, StatShardId]
  play: number
  winRate: number
  pickRate: number
}

export interface ChampionLiveMeta {
  source: string
  patchVersion: string
  championKey: number
  role: Role
  winRate: number
  pickRate: number
  banRate: number
  tier: Tier
  bootsId: string | null
  coreItems: string[]
  situationalItems: {
    id: string
    pickRate: number
    winRate: number
  }[]
  skillOrder: {
    firstThreeLevels: ['Q' | 'W' | 'E', 'Q' | 'W' | 'E', 'Q' | 'W' | 'E']
    maxOrder: ('R' | 'Q' | 'W' | 'E')[]
    shortOrder: string
    pickRate: number
  } | null
  summonerSpellIds: [string, string] | null
  runePages: MetaRuneOption[]
  counters: MetaCounterEntry[]
}

export interface UpdaterState {
  status:
    | 'idle'
    | 'checking'
    | 'available'
    | 'downloading'
    | 'downloaded'
    | 'up-to-date'
    | 'error'
  currentVersion: string
  latestVersion: string | null
  percent: number
  message: string | null
}

export interface ElectronWindowState {
  alwaysOnTop: boolean
  width: number
}

export interface HextechElectronApi {
  isDesktop: boolean
  getLcuStatus: () => Promise<LcuStatus>
  refreshLcu: () => Promise<LcuStatus>
  setAutoAccept: (enabled: boolean) => Promise<boolean>
  importRunes: (payload: LcuImportRunePayload) => Promise<LcuImportResult>
  importItemSet: (payload: LcuImportItemSetPayload) => Promise<LcuImportResult>
  scoutLcuLobby: () => Promise<ScoutMatchResult>
  scoutLiveLobby: (params: {
    apiKey: string
    region: RiotRegion
    players: {
      side: 'ally' | 'enemy'
      summonerId: number | null
      puuid: string | null
      championKey: number
      role: Role
    }[]
  }) => Promise<ScoutMatchResult>
  getWindowState: () => Promise<ElectronWindowState>
  setAlwaysOnTop: (enabled: boolean) => Promise<boolean>
  setCompactMode: (enabled: boolean) => Promise<boolean>
  getOverlayState: () => Promise<OverlayState>
  toggleOverlay: (forceVisible?: boolean) => Promise<OverlayState>
  setOverlayShortcut: (shortcut: OverlayShortcut) => Promise<OverlayState>
  setOverlayScale: (scale: number) => Promise<OverlayState>
  setAutoToggleOverlay?: (enabled: boolean) => Promise<boolean>
  syncOverlayData: (data: OverlayDataSnapshot) => void
  getOverlayData: () => Promise<OverlayDataSnapshot | null>
  getLiveGameData: () => Promise<LiveGameSnapshot | null>
  getMetaTierList: (patchVersion: string) => Promise<MetaTierListData | null>
  getChampionMeta: (params: {
    championKey: number
    role: Role
    patchVersion: string
  }) => Promise<ChampionLiveMeta | null>
  getUpdaterState: () => Promise<UpdaterState>
  checkForUpdates: () => Promise<UpdaterState>
  installUpdate: () => Promise<boolean>
  onUpdaterStatus: (callback: (state: UpdaterState) => void) => () => void
  onLiveGameUpdate: (callback: (snapshot: LiveGameSnapshot | null) => void) => () => void
  onOverlayState: (callback: (state: OverlayState) => void) => () => void
  onOverlayData: (callback: (data: OverlayDataSnapshot) => void) => () => void
  onLcuStatus: (callback: (status: LcuStatus) => void) => () => void
  onChampSelect: (callback: (session: LcuChampSelectSession) => void) => () => void
  onMatchAccepted?: (callback: (info: { acceptedAt: number }) => void) => () => void
}

declare global {
  interface Window {
    hextechElectron?: HextechElectronApi
  }
}
