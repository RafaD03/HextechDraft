import type { Role, RuneTreeId, StatShardId, StatShardMeta, Tier } from '../types/lol'

export const ROLES: { id: Role; label: string; shortLabel: string }[] = [
  { id: 'top', label: 'Top', shortLabel: 'TOP' },
  { id: 'jungle', label: 'Jungla', shortLabel: 'JGL' },
  { id: 'mid', label: 'Mid', shortLabel: 'MID' },
  { id: 'adc', label: 'ADC', shortLabel: 'ADC' },
  { id: 'support', label: 'Support', shortLabel: 'SUP' },
]

export const ROLE_LABELS: Record<Role, string> = {
  top: 'Top',
  jungle: 'Jungla',
  mid: 'Mid',
  adc: 'ADC',
  support: 'Support',
}

export const RIOT_TAG_LABELS: Record<string, string> = {
  Fighter: 'Luchador',
  Tank: 'Tanque',
  Mage: 'Mago',
  Assassin: 'Asesino',
  Marksman: 'Tirador',
  Support: 'Apoyo',
}

export const RUNE_TREES: Record<
  RuneTreeId,
  {
    id: number
    ddragonKey: string
    name: string
    iconPath: string
    color: string
    bg: string
    border: string
    accent: string
  }
> = {
  precision: {
    id: 8000,
    ddragonKey: 'Precision',
    name: 'Precisión',
    iconPath: 'perk-images/Styles/7201_Precision.png',
    color: 'text-amber-300',
    bg: 'bg-amber-500/10',
    border: 'border-amber-400/30',
    accent: '#e2b959',
  },
  domination: {
    id: 8100,
    ddragonKey: 'Domination',
    name: 'Dominación',
    iconPath: 'perk-images/Styles/7200_Domination.png',
    color: 'text-rose-400',
    bg: 'bg-rose-500/10',
    border: 'border-rose-500/30',
    accent: '#ef4444',
  },
  sorcery: {
    id: 8200,
    ddragonKey: 'Sorcery',
    name: 'Brujería',
    iconPath: 'perk-images/Styles/7202_Sorcery.png',
    color: 'text-indigo-300',
    bg: 'bg-indigo-500/10',
    border: 'border-indigo-400/30',
    accent: '#818cf8',
  },
  resolve: {
    id: 8400,
    ddragonKey: 'Resolve',
    name: 'Valor',
    iconPath: 'perk-images/Styles/7204_Resolve.png',
    color: 'text-emerald-300',
    bg: 'bg-emerald-500/10',
    border: 'border-emerald-400/30',
    accent: '#34d399',
  },
  inspiration: {
    id: 8300,
    ddragonKey: 'Inspiration',
    name: 'Inspiración',
    iconPath: 'perk-images/Styles/7203_Whimsy.png',
    color: 'text-cyan-300',
    bg: 'bg-cyan-500/10',
    border: 'border-cyan-400/30',
    accent: '#22d3ee',
  },
}

export const STAT_SHARDS: Record<StatShardId, StatShardMeta> = {
  adaptive: {
    id: 'adaptive',
    perkId: 5008,
    name: 'Fuerza Adaptable (+9)',
    iconPath: 'perk-images/StatMods/StatModsAdaptiveForceIcon.png',
  },
  attack_speed: {
    id: 'attack_speed',
    perkId: 5005,
    name: 'Velocidad de Ataque (+10%)',
    iconPath: 'perk-images/StatMods/StatModsAttackSpeedIcon.png',
  },
  ability_haste: {
    id: 'ability_haste',
    perkId: 5007,
    name: 'Aceleración de Habilidad (+8)',
    iconPath: 'perk-images/StatMods/StatModsCDRScalingIcon.png',
  },
  move_speed: {
    id: 'move_speed',
    perkId: 5010,
    name: 'Velocidad de Movimiento (+2%)',
    iconPath: 'perk-images/StatMods/StatModsMovementSpeedIcon.png',
  },
  health_scaling: {
    id: 'health_scaling',
    perkId: 5001,
    name: 'Vida Escalable (+10-180)',
    iconPath: 'perk-images/StatMods/StatModsHealthScalingIcon.png',
  },
  health_flat: {
    id: 'health_flat',
    perkId: 5011,
    name: 'Vida Fija (+65)',
    iconPath: 'perk-images/StatMods/StatModsHealthPlusIcon.png',
  },
  tenacity: {
    id: 'tenacity',
    perkId: 5013,
    name: 'Tenacidad y Res. Ralentización',
    iconPath: 'perk-images/StatMods/StatModsTenacityIcon.png',
  },
}

export const TIER_STYLES: Record<Tier, string> = {
  'S+': 'bg-gradient-to-r from-amber-500/25 to-orange-500/25 text-amber-300 border-amber-400/50',
  S: 'bg-cyan-500/20 text-cyan-300 border-cyan-400/40',
  A: 'bg-indigo-500/20 text-indigo-300 border-indigo-400/40',
  B: 'bg-slate-600/25 text-slate-300 border-slate-500/40',
}

export const FALLBACK_DDRAGON_VERSION = '16.24.1'
export const DDRAGON_CDN_BASE = 'https://ddragon.leagueoflegends.com/cdn'

export function getChampionAvatarUrl(
  ddragonKey: string,
  version: string = FALLBACK_DDRAGON_VERSION
): string {
  return `${DDRAGON_CDN_BASE}/${version}/img/champion/${ddragonKey}.png`
}

export function getRuneIconUrl(iconPath: string): string {
  return `${DDRAGON_CDN_BASE}/img/${iconPath}`
}

export function getSummonerSpellIconUrl(
  spellId: string,
  version: string = FALLBACK_DDRAGON_VERSION
): string {
  return `${DDRAGON_CDN_BASE}/${version}/img/spell/${spellId}.png`
}

export function getItemIconUrl(
  itemId: string,
  version: string = FALLBACK_DDRAGON_VERSION
): string {
  return `${DDRAGON_CDN_BASE}/${version}/img/item/${itemId}.png`
}

export const OVERLAY_SHORTCUT_OPTIONS: {
  id: import('../types/lol').OverlayShortcut
  label: string
  hint: string
}[] = [
  { id: 'F8', label: 'F8', hint: 'Recomendada (no usada por LoL)' },
  { id: 'Insert', label: 'Insert', hint: 'Tecla dedicada libre' },
  { id: 'F9', label: 'F9', hint: 'Alternativa de función' },
  { id: 'Ctrl+Shift+H', label: 'Ctrl+Shift+H', hint: 'Combinación segura' },
]

export const RIOT_REGIONS: { id: import('../types/lol').RiotRegion; label: string }[] = [
  { id: 'EUW1', label: 'EUW (Europa Oeste)' },
  { id: 'EUN1', label: 'EUNE (Europa Nórdica y Este)' },
  { id: 'NA1', label: 'NA (Norteamérica)' },
  { id: 'LA1', label: 'LAN (Latinoamérica Norte)' },
  { id: 'LA2', label: 'LAS (Latinoamérica Sur)' },
  { id: 'BR1', label: 'BR (Brasil)' },
  { id: 'KR', label: 'KR (Corea)' },
  { id: 'TR1', label: 'TR (Turquía)' },
  { id: 'OC1', label: 'OCE (Oceanía)' },
  { id: 'JP1', label: 'JP (Japón)' },
]

export const SAMPLE_ENEMY_DRAFTS: {
  name: string
  description: string
  enemies: Record<Role, string>
}[] = [
  {
    name: 'Composición de Movilidad & Dive',
    description: 'Darius, Lee Sin, Ahri, Jinx, Thresh',
    enemies: {
      top: 'darius',
      jungle: 'leesin',
      mid: 'ahri',
      adc: 'jinx',
      support: 'thresh',
    },
  },
  {
    name: 'Composición Full AD & Asesinos',
    description: "Aatrox, Kha'Zix, Zed, Caitlyn, Leona",
    enemies: {
      top: 'aatrox',
      jungle: 'khazix',
      mid: 'zed',
      adc: 'caitlyn',
      support: 'leona',
    },
  },
  {
    name: 'Composición AP & Control',
    description: "Mordekaiser, Lillia, Syndra, Kai'Sa, Nautilus",
    enemies: {
      top: 'mordekaiser',
      jungle: 'lillia',
      mid: 'syndra',
      adc: 'kaisa',
      support: 'nautilus',
    },
  },
]
