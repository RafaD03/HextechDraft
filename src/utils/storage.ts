import type { ChampionPool, OverlayShortcut, RiotApiSettings, Role } from '../types/lol'

const POOL_STORAGE_KEY = 'hextechdraft_champion_pool_v1'
const SETTINGS_STORAGE_KEY = 'hextechdraft_riot_settings_v1'
const ONBOARDING_STORAGE_KEY = 'hextechdraft_onboarding_seen_v1'
const VALID_SHORTCUTS: OverlayShortcut[] = ['F8', 'Insert', 'F9', 'Ctrl+Shift+H']

export const MIN_OVERLAY_SCALE = 70
export const MAX_OVERLAY_SCALE = 115
export const DEFAULT_OVERLAY_SCALE = 90

export function clampOverlayScale(value: unknown): number {
  const num = Number(value)
  if (!Number.isFinite(num)) return DEFAULT_OVERLAY_SCALE
  return Math.max(MIN_OVERLAY_SCALE, Math.min(MAX_OVERLAY_SCALE, Math.round(num)))
}

export function hasSeenOnboarding(): boolean {
  try {
    return localStorage.getItem(ONBOARDING_STORAGE_KEY) === '1'
  } catch {
    return true
  }
}

export function markOnboardingSeen(): void {
  try {
    localStorage.setItem(ONBOARDING_STORAGE_KEY, '1')
  } catch {
    // Ignore storage issues
  }
}

export const EMPTY_POOL: ChampionPool = {
  top: [],
  jungle: [],
  mid: [],
  adc: [],
  support: [],
}

export const DEFAULT_SETTINGS: RiotApiSettings = {
  apiKey: '',
  region: 'EUW1',
  overlayShortcut: 'F8',
  overlayScale: DEFAULT_OVERLAY_SCALE,
  autoAcceptMatch: true,
  autoImportBuild: true,
}

export function loadChampionPool(): ChampionPool {
  try {
    const raw = localStorage.getItem(POOL_STORAGE_KEY)
    if (!raw) return { ...EMPTY_POOL }
    const parsed = JSON.parse(raw) as Partial<ChampionPool>
    return {
      top: Array.isArray(parsed.top) ? parsed.top : [],
      jungle: Array.isArray(parsed.jungle) ? parsed.jungle : [],
      mid: Array.isArray(parsed.mid) ? parsed.mid : [],
      adc: Array.isArray(parsed.adc) ? parsed.adc : [],
      support: Array.isArray(parsed.support) ? parsed.support : [],
    }
  } catch {
    return { ...EMPTY_POOL }
  }
}

export function saveChampionPool(pool: ChampionPool): void {
  try {
    localStorage.setItem(POOL_STORAGE_KEY, JSON.stringify(pool))
  } catch {
    // Ignore storage quota issues
  }
}

export function toggleChampionInPool(
  pool: ChampionPool,
  role: Role,
  championId: string
): ChampionPool {
  const current = pool[role] ?? []
  const exists = current.includes(championId)
  const nextRoleList = exists
    ? current.filter((id) => id !== championId)
    : [...current, championId]
  return {
    ...pool,
    [role]: nextRoleList,
  }
}

export function loadRiotSettings(): RiotApiSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY)
    if (!raw) return { ...DEFAULT_SETTINGS }
    const parsed = JSON.parse(raw) as Partial<RiotApiSettings>
    const shortcut =
      parsed.overlayShortcut && VALID_SHORTCUTS.includes(parsed.overlayShortcut)
        ? parsed.overlayShortcut
        : 'F8'
    return {
      apiKey: typeof parsed.apiKey === 'string' ? parsed.apiKey : '',
      region: parsed.region || 'EUW1',
      overlayShortcut: shortcut,
      overlayScale: clampOverlayScale(parsed.overlayScale),
      autoAcceptMatch:
        typeof parsed.autoAcceptMatch === 'boolean' ? parsed.autoAcceptMatch : true,
      autoImportBuild:
        typeof parsed.autoImportBuild === 'boolean' ? parsed.autoImportBuild : true,
    }
  } catch {
    return { ...DEFAULT_SETTINGS }
  }
}

export function saveRiotSettings(settings: RiotApiSettings): void {
  try {
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings))
  } catch {
    // Ignore storage issues
  }
}
