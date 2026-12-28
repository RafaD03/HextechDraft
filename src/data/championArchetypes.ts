import type {
  Champion,
  ChampionLiveMeta,
  DamageType,
  DDragonAssets,
  PlaystyleTag,
} from '../types/lol'

export type BuildArchetype =
  | 'ap-mage'
  | 'ap-bruiser'
  | 'ap-assassin'
  | 'ad-bruiser'
  | 'ad-assassin'
  | 'marksman'
  | 'tank'
  | 'enchanter'

export interface EffectiveBuildProfile {
  archetype: BuildArchetype
  isAp: boolean
  isAd: boolean
  isTank: boolean
  isBruiser: boolean
  isAssassin: boolean
  isMarksman: boolean
  isEnchanter: boolean
}

// Authoritative damageType overrides for champions whose Riot Data Dragon info/tags are misleading
// (e.g., Gwen is ["Fighter"] with attack:7/magic:5, Diana/Fizz/Elise/Kayle/Kennen/Azir have attack>=6 & magic>=6,
// Amumu/Zac/Malphite/Nunu/Maokai/Sejuani/Galio are Tanks with high magic, etc.)
export const AUTHORITATIVE_DAMAGE_TYPE: Record<string, DamageType> = {
  // AP Fighters / AP Skirmishers / AP Bruisers
  gwen: 'AP',
  diana: 'AP',
  mordekaiser: 'AP',
  lillia: 'AP',
  sylas: 'AP',
  rumble: 'AP',
  singed: 'AP',
  gragas: 'AP',
  vladimir: 'AP',
  swain: 'AP',
  aurora: 'AP',
  kennen: 'AP',
  kayle: 'AP',
  teemo: 'AP',
  azir: 'AP',
  cassiopeia: 'AP',
  ryze: 'AP',
  viktor: 'AP',
  karthus: 'AP',
  aurelionsol: 'AP',
  anivia: 'AP',
  brand: 'AP',
  malzahar: 'AP',
  zyra: 'AP',
  heimerdinger: 'AP',
  fiddlesticks: 'AP',
  ivern: 'AP',
  taliyah: 'AP',
  morgana: 'AP',
  neeko: 'AP',
  lissandra: 'AP',
  orianna: 'AP',
  syndra: 'AP',
  ahri: 'AP',
  vex: 'AP',
  hwei: 'AP',
  mel: 'AP',
  lux: 'AP',
  xerath: 'AP',
  velkoz: 'AP',
  veigar: 'AP',
  zoe: 'AP',
  ziggs: 'AP',
  twistedfate: 'AP',
  annie: 'AP',
  seraphine: 'AP',
  karma: 'AP',
  bard: 'AP',

  // Enchanter & Utility Supports
  janna: 'AP',
  lulu: 'AP',
  milio: 'AP',
  nami: 'AP',
  rakan: 'AP',
  renata: 'AP',
  sona: 'AP',
  soraka: 'AP',
  yuumi: 'AP',
  zilean: 'AP',

  // Newest champions
  locke: 'AD',
  yunara: 'AD',
  zaahen: 'AD',

  // AP Assassins
  akali: 'AP',
  ekko: 'AP',
  fizz: 'AP',
  katarina: 'AP',
  kassadin: 'AP',
  evelynn: 'AP',
  elise: 'AP',
  nidalee: 'AP',
  leblanc: 'AP',

  // True Tanks (keep tank archetype even when Data Dragon includes Fighter/Mage tags)
  ornn: 'Tanque',
  shen: 'Tanque',
  sion: 'Tanque',
  ksante: 'Tanque',
  drmundo: 'Tanque',
  poppy: 'Tanque',
  skarner: 'Tanque',
  tahmkench: 'Tanque',
  malphite: 'Tanque',
  maokai: 'Tanque',
  chogath: 'Tanque',
  sejuani: 'Tanque',
  zac: 'Tanque',
  amumu: 'Tanque',
  rammus: 'Tanque',
  nunu: 'Tanque',
  galio: 'Tanque',
  braum: 'Tanque',
  leona: 'Tanque',
  nautilus: 'Tanque',
  alistar: 'Tanque',
  blitzcrank: 'Tanque',
  rell: 'Tanque',
  thresh: 'Tanque',
  taric: 'Tanque',

  // AD Fighters / Bruisers (even when Data Dragon includes Tank secondary tag)
  trundle: 'AD',
  darius: 'AD',
  garen: 'AD',
  sett: 'AD',
  aatrox: 'AD',
  renekton: 'AD',
  riven: 'AD',
  fiora: 'AD',
  camille: 'AD',
  irelia: 'AD',
  jax: 'AD',
  nasus: 'AD',
  yorick: 'AD',
  illaoi: 'AD',
  urgot: 'AD',
  kled: 'AD',
  olaf: 'AD',
  warwick: 'AD',
  briar: 'AD',
  ambessa: 'AD',
  hecarim: 'AD',
  vi: 'AD',
  jarvaniv: 'AD',
  xinzhao: 'AD',
  leesin: 'AD',
  monkeyking: 'AD',
  reksai: 'AD',
  pantheon: 'AD',
  gnar: 'AD',
  jayce: 'AD',
  yasuo: 'AD',
  yone: 'AD',
  tryndamere: 'AD',
  masteryi: 'AD',
  belveth: 'AD',
  viego: 'AD',
  nocturne: 'AD',
  kindred: 'AD',
  graves: 'AD',
  kayn: 'AD',
  gangplank: 'AD',
  nilah: 'AD',

  // AD Assassins
  zed: 'AD',
  talon: 'AD',
  qiyana: 'AD',
  khazix: 'AD',
  rengar: 'AD',
  pyke: 'AD',
  naafiri: 'AD',
  akshan: 'AD',

  // Genuine Hybrid / Adaptive champions (resolved further by live meta core / owned items!)
  kaisa: 'Híbrido',
  kogmaw: 'Híbrido',
  varus: 'Híbrido',
  shyvana: 'Híbrido',
  volibear: 'Híbrido',
  udyr: 'Híbrido',
  shaco: 'Híbrido',
  ezreal: 'AD',
  corki: 'AD',
  smolder: 'AD',
  twitch: 'AD',
  jinx: 'AD',
  caitlyn: 'AD',
  jhin: 'AD',
  vayne: 'AD',
  lucian: 'AD',
  missfortune: 'AD',
  ashe: 'AD',
  draven: 'AD',
  sivir: 'AD',
  tristana: 'AD',
  xayah: 'AD',
  kalista: 'AD',
  aphelios: 'AD',
  samira: 'AD',
  zeri: 'AD',
  senna: 'AD',
  quinn: 'AD',
}

export const ENCHANTER_IDS = new Set([
  'janna',
  'lulu',
  'nami',
  'soraka',
  'sona',
  'milio',
  'karma',
  'renata',
  'seraphine',
  'yuumi',
  'ivern',
  'zilean',
  'bard',
  'rakan',
])

export const AP_BRUISER_IDS = new Set([
  'gwen',
  'mordekaiser',
  'lillia',
  'diana',
  'sylas',
  'rumble',
  'singed',
  'gragas',
  'vladimir',
  'swain',
  'kayle',
  'kennen',
])

export const AP_ASSASSIN_IDS = new Set([
  'akali',
  'ekko',
  'fizz',
  'katarina',
  'kassadin',
  'evelynn',
  'elise',
  'nidalee',
  'leblanc',
  'aurora',
  'ahri',
])

export const AD_ASSASSIN_IDS = new Set([
  'zed',
  'talon',
  'qiyana',
  'khazix',
  'rengar',
  'pyke',
  'naafiri',
  'kayn',
  'shaco',
  'locke',
])

export const AD_BRUISER_IDS = new Set([
  'trundle',
  'darius',
  'garen',
  'sett',
  'aatrox',
  'renekton',
  'riven',
  'fiora',
  'camille',
  'irelia',
  'jax',
  'nasus',
  'yorick',
  'illaoi',
  'urgot',
  'kled',
  'olaf',
  'warwick',
  'briar',
  'ambessa',
  'hecarim',
  'vi',
  'jarvaniv',
  'xinzhao',
  'leesin',
  'monkeyking',
  'reksai',
  'pantheon',
  'gnar',
  'jayce',
  'yasuo',
  'yone',
  'tryndamere',
  'masteryi',
  'belveth',
  'viego',
  'nocturne',
  'gangplank',
  'nilah',
  'zaahen',
  'volibear',
  'udyr',
  'shyvana',
])

export const HYPER_SCALING_IDS = new Set([
  'gwen',
  'kayle',
  'kassadin',
  'vladimir',
  'smolder',
  'aurelionsol',
  'veigar',
  'nasus',
  'senna',
  'jinx',
  'vayne',
  'kogmaw',
  'kaisa',
  'azir',
  'cassiopeia',
  'ryze',
  'fiora',
  'jax',
  'camille',
  'gangplank',
  'ornn',
  'sion',
  'drmundo',
  'chogath',
  'belveth',
  'masteryi',
  'nilah',
  'aphelios',
  'zeri',
  'twitch',
])

// Strictly AD-only offensive/bruiser/marksman items (MUST NEVER be recommended to pure AP champions!)
export const AD_ONLY_ITEM_IDS = new Set([
  '3156', // Fauces de Malmortius
  '3153', // Hoja del rey arruinado
  '3071', // Cuchilla negra
  '3026', // Ángel de la guarda
  '3053', // Calibrador de Sterak
  '6609', // Mecanoespada punki
  '3033', // Recordatorio letal
  '3036', // Recuerdos de lord Dominik
  '6694', // Rencor de Serylda
  '3074', // Hidra voraz
  '3748', // Hidra titánica
  '3078', // Fuerza de trinidad
  '3181', // Rompecascos
  '3031', // Filo infinito
  '6672', // Verdugo de krakens
  '3091', // Final del ingenio
  '3142', // Filo fantasmal de Youmuu
  '6692', // Eclipse
  '3814', // Filo de la noche
  '6333', // Baile de la muerte
  '3161', // Lanza de Shojin
  '6610', // Cielo desgarrado
  '3072', // Sanguinaria
  '3046', // Bailarín espectral
  '3085', // Huracán de Runaan
  '3094', // Cañón de fuego rápido
  '6676', // Recaudadora
  '3508', // Segador de esencia
  '3032', // Flechas salvajes de Yun Tal
  '3139', // Cimitarra mercurial
  '6698', // Hidra profana
  '6697', // Arrogancia
  '6699', // Voltaico
])

// Strictly AP-only items (MUST NEVER be recommended to pure AD champions!)
export const AP_ONLY_ITEM_IDS = new Set([
  '3157', // Reloj de arena de Zhonya
  '3102', // Velo del hada de la muerte
  '3135', // Bastón del Vacío
  '3137', // Flor de la cripta
  '3165', // Morellonomicón
  '3089', // Sombrero mortal de Rabadon
  '6653', // Tormento de Liandry
  '6655', // Eco de Luden
  '3116', // Cetro de cristal de Rylai
  '4645', // Llamasombría
  '3115', // Diente de Nashor
  '4633', // Agrietador
  '2503', // Antorcha de fuego negro
  '3100', // Perdición del liche
  '3118', // Malignidad
  '4629', // Impulso cósmico
  '4646', // Oleada tormentosa
  '6657', // Vara de las edades
  '3003', // Bastón del arcángel
  '3152', // Cinturón cohete hextech
  '4628', // Enfoque al horizonte
])

const BOOT_IDS_LOCAL = new Set(['3006', '3020', '3047', '3111', '3158', '3009', '3117', '3005'])

export function getAuthoritativeDamageType(
  championId: string,
  riotTags: string[],
  info: { attack: number; defense: number; magic: number }
): DamageType {
  const key = championId.toLowerCase()
  const override = AUTHORITATIVE_DAMAGE_TYPE[key]
  if (override) return override

  // Sensible fallback for any future newly-released champion
  const primaryTag = riotTags[0]
  if (primaryTag === 'Tank') return 'Tanque'
  if (primaryTag === 'Mage') return 'AP'
  if (primaryTag === 'Support' && !riotTags.includes('Tank')) return 'AP'
  if (info.magic >= info.attack + 2) return 'AP'
  if (info.attack >= 7 && info.magic >= 7) return 'Híbrido'
  if (info.magic > info.attack) return 'AP'
  return 'AD'
}

export function getAuthoritativeExtraTags(championId: string): PlaystyleTag[] {
  const key = championId.toLowerCase()
  const extra: PlaystyleTag[] = []
  if (HYPER_SCALING_IDS.has(key)) extra.push('scaling')
  if (AP_BRUISER_IDS.has(key)) extra.push('bruiser')
  if (AP_ASSASSIN_IDS.has(key)) extra.push('assassin')
  return extra
}

/**
 * Resolves the champion's TRUE effective build profile (AP vs AD vs Tank vs Bruiser vs Assassin vs Marksman vs Enchanter),
 * cross-checking authoritative champion identity with real OP.GG Meta Core items AND the player's equipped live items!
 */
export function resolveEffectiveBuildProfile(
  champion: Champion,
  assets: DDragonAssets,
  liveMeta?: ChampionLiveMeta | null,
  ownedItemIds?: Iterable<string>
): EffectiveBuildProfile {
  const key = champion.id.toLowerCase()
  const authDamage = AUTHORITATIVE_DAMAGE_TYPE[key] ?? champion.damageType

  // Inspect actual AP vs AD item orientation from liveMeta.coreItems + player's own inventory
  const signalIds: string[] = []
  if (liveMeta?.coreItems?.length) {
    signalIds.push(...liveMeta.coreItems)
  }
  if (ownedItemIds) {
    for (const id of ownedItemIds) signalIds.push(id)
  }

  let apItemSignals = 0
  let adItemSignals = 0
  let tankItemSignals = 0

  for (const rawId of signalIds) {
    const id = String(rawId)
    if (BOOT_IDS_LOCAL.has(id)) continue
    const tags = assets.itemsById[id]?.tags ?? []
    const isApItem = AP_ONLY_ITEM_IDS.has(id) || tags.includes('SpellDamage')
    const isAdItem = AD_ONLY_ITEM_IDS.has(id) || (tags.includes('Damage') && !tags.includes('SpellDamage'))
    const isPureTankItem =
      !isApItem &&
      !isAdItem &&
      (tags.includes('Armor') || tags.includes('SpellBlock')) &&
      tags.includes('Health')

    if (isApItem) apItemSignals += 1
    if (isAdItem) adItemSignals += 1
    if (isPureTankItem) tankItemSignals += 1
  }

  const isEnchanter = ENCHANTER_IDS.has(key)
  const isMarksman =
    !isEnchanter &&
    !AD_BRUISER_IDS.has(key) &&
    !AP_BRUISER_IDS.has(key) &&
    champion.riotTags.includes('Marksman') &&
    key !== 'teemo' &&
    key !== 'azir'
  const isTrueTank =
    authDamage === 'Tanque' ||
    (champion.riotTags[0] === 'Tank' && !AP_BRUISER_IDS.has(key) && authDamage !== 'AD')

  // Determine effective AP vs AD orientation (real build signals break ties for Hybrid/adaptive builds!)
  let isAp = authDamage === 'AP'
  let isAd = authDamage === 'AD'

  if (authDamage === 'Híbrido') {
    if (apItemSignals >= 1 && apItemSignals > adItemSignals) {
      isAp = true
      isAd = false
    } else if (adItemSignals >= 1 && adItemSignals > apItemSignals) {
      isAp = false
      isAd = true
    } else {
      isAp = false
      isAd = true
    }
  } else if (apItemSignals >= 2 && adItemSignals === 0 && !isTrueTank) {
    // Player or current patch meta is clearly building pure AP (e.g., AP Shyvana / AP Kai'Sa / Gwen)
    isAp = true
    isAd = false
  } else if (adItemSignals >= 2 && apItemSignals === 0 && !isTrueTank) {
    isAp = false
    isAd = true
  }

  // Pure tank override only if not building AP/AD carry items
  const effectiveTank = isTrueTank && apItemSignals < 2 && adItemSignals < 2 && tankItemSignals >= 0

  const isApAssassin = !effectiveTank && isAp && AP_ASSASSIN_IDS.has(key)
  const isApBruiser =
    !effectiveTank && isAp && !isApAssassin && (AP_BRUISER_IDS.has(key) || champion.riotTags.includes('Fighter'))
  const isAdAssassin =
    !effectiveTank && isAd && !isMarksman && (AD_ASSASSIN_IDS.has(key) || (!AD_BRUISER_IDS.has(key) && champion.riotTags[0] === 'Assassin'))
  const isAdBruiser = !effectiveTank && isAd && !isMarksman && !isAdAssassin

  let archetype: BuildArchetype = 'ad-bruiser'
  if (isEnchanter) archetype = 'enchanter'
  else if (effectiveTank) archetype = 'tank'
  else if (isMarksman && !isAp) archetype = 'marksman'
  else if (isApBruiser) archetype = 'ap-bruiser'
  else if (isApAssassin) archetype = 'ap-assassin'
  else if (isAp) archetype = 'ap-mage'
  else if (isAdAssassin) archetype = 'ad-assassin'
  else archetype = 'ad-bruiser'

  return {
    archetype,
    isAp: isAp || isEnchanter,
    isAd: isAd && !effectiveTank && !isEnchanter,
    isTank: effectiveTank,
    isBruiser: isApBruiser || isAdBruiser,
    isAssassin: isApAssassin || isAdAssassin,
    isMarksman: isMarksman && !isAp,
    isEnchanter,
  }
}

/**
 * Hard compatibility guard: prevents recommending AD-only items to AP champions
 * or AP-only items to AD champions (even in edge cases or fallbacks!).
 */
export function isItemCompatibleWithProfile(
  itemId: string,
  profile: EffectiveBuildProfile
): boolean {
  if (profile.isAp && !profile.isAd) {
    if (AD_ONLY_ITEM_IDS.has(itemId)) return false
  }
  if (profile.isAd && !profile.isAp) {
    if (AP_ONLY_ITEM_IDS.has(itemId)) return false
  }
  if (profile.isTank && !profile.isAp && !profile.isAd) {
    if (AD_ONLY_ITEM_IDS.has(itemId) || AP_ONLY_ITEM_IDS.has(itemId)) return false
  }
  return true
}
