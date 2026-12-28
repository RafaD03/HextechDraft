import {
  CURATED_CHAMPIONS,
  CURATED_CHAMPIONS_BY_ID,
  CURATED_CHAMPIONS_BY_KEY,
} from '../data/champions'
import {
  DDRAGON_CDN_BASE,
  FALLBACK_DDRAGON_VERSION,
  getChampionAvatarUrl,
  getItemIconUrl,
  getSummonerSpellIconUrl,
} from '../data/constants'
import { inferRolesFromRiotTags } from '../data/roleMap'
import type {
  Champion,
  CounterInfo,
  DamageType,
  DDragonAssets,
  DDragonItem,
  DDragonRuneItem,
  DDragonRuneTree,
  DDragonSummonerSpell,
  PlaystyleTag,
  Role,
  RunePage,
  RuneTreeId,
  Tier,
} from '../types/lol'

interface RawDDragonChampion {
  id: string
  key: string
  name: string
  title: string
  info: {
    attack: number
    defense: number
    magic: number
    difficulty: number
  }
  image: {
    full: string
  }
  tags: string[]
}

const VERSIONS_URL = 'https://ddragon.leagueoflegends.com/api/versions.json'
const CACHE_KEY = 'hextechdraft_ddragon_v4'

interface RawDDragonItem {
  name: string
  plaintext?: string
  gold?: { total?: number }
  tags?: string[]
  image?: { full?: string }
}

/** Stable deterministic hash in [0, 1) from a string so mock stats never jump on reload */
function hashUnit(seed: string): number {
  let h = 2166136261
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return (h >>> 0) / 4294967296
}

function capitalizeTitle(title: string): string {
  if (!title) return ''
  return title.charAt(0).toUpperCase() + title.slice(1)
}

function inferDamageType(raw: RawDDragonChampion): DamageType {
  const { attack, magic, defense } = raw.info
  const isFighter = raw.tags.includes('Fighter')
  // Prioritize Fighter/Bruiser over Tank whenever a champion has both tags (e.g. Trundle, Darius, Garen, Sett)
  if (!isFighter && raw.tags[0] === 'Tank' && defense >= 7 && magic <= 6 && attack <= 6) {
    return 'Tanque'
  }
  if (attack >= 6 && magic >= 6) return 'Híbrido'
  if (magic > attack) return 'AP'
  if (raw.tags.includes('Mage') && attack <= 4) return 'AP'
  return 'AD'
}

function inferDifficulty(diff: number): Champion['difficulty'] {
  if (diff <= 3) return 'Baja'
  if (diff <= 6) return 'Media'
  return 'Alta'
}

function inferPlaystyleTags(
  raw: RawDDragonChampion,
  primaryRole: Role,
  damageType: DamageType
): PlaystyleTag[] {
  const tags = new Set<PlaystyleTag>()
  const rt = raw.tags

  if (rt.includes('Assassin')) {
    tags.add('assassin')
    tags.add('dash')
    tags.add('early-game')
  }
  const hasFighter = rt.includes('Fighter')
  if (hasFighter) {
    tags.add('bruiser')
    if (primaryRole === 'top') tags.add('splitpush')
    if (raw.info.attack >= 7) tags.add('early-game')
    else tags.add('scaling')
  }
  if (rt.includes('Tank') && !hasFighter) {
    tags.add('tank')
    tags.add('engage')
    tags.add('cc-heavy')
    if (raw.info.defense >= 8) tags.add('anti-ad')
  }
  if (rt.includes('Mage')) {
    tags.add('mage')
    if (raw.info.magic >= 8) tags.add('poke')
    tags.add('scaling')
  }
  if (rt.includes('Marksman')) {
    tags.add('hypercarry')
    tags.add('scaling')
    if (raw.info.attack >= 9) tags.add('anti-tank')
  }
  if (rt.includes('Support')) {
    if (rt.includes('Tank')) {
      tags.add('engage')
      tags.add('cc-heavy')
    } else {
      tags.add('enchanter')
      tags.add('healing')
      tags.add('anti-assassin')
    }
  }

  // Known dash / mobility champions heuristic
  const dashIds = new Set([
    'akali', 'akshan', 'ambessa', 'aurora', 'belveth', 'briar', 'ekko', 'fiora',
    'fizz', 'gnar', 'graves', 'gwen', 'hecarim', 'irelia', 'jarvaniv', 'kalista',
    'kassadin', 'katarina', 'kayn', 'kindred', 'kled', 'ksante', 'leblanc',
    'lucian', 'naafiri', 'nidalee', 'nilah', 'pyke', 'qiyana', 'rakan', 'reksai',
    'renekton', 'rengar', 'riven', 'samira', 'shaco', 'sylas', 'talon', 'tristana',
    'tryndamere', 'yone', 'zeri',
  ])
  if (dashIds.has(raw.id.toLowerCase())) tags.add('dash')

  const antiTankIds = new Set([
    'fiora', 'gwen', 'brand', 'cassiopeia', 'kogmaw', 'trundle', 'velkoz', 'varus', 'kayn',
  ])
  if (antiTankIds.has(raw.id.toLowerCase())) tags.add('anti-tank')

  const antiDashIds = new Set([
    'cassiopeia', 'malzahar', 'singed', 'taliyah', 'janna', 'alistar',
  ])
  if (antiDashIds.has(raw.id.toLowerCase())) tags.add('anti-dash')

  if (damageType === 'Tanque' && !tags.has('tank')) tags.add('tank')
  if (tags.size === 0) tags.add('scaling')
  return Array.from(tags)
}

function inferThreatLabel(raw: RawDDragonChampion, primaryRole: Role): string {
  const primary = raw.tags[0]
  if (primary === 'Assassin') return 'Alto burst y presión de asesinato'
  if (primary === 'Tank') {
    return primaryRole === 'support'
      ? 'Iniciación resistente y control de masas'
      : 'Línea frontal sólida e iniciación en área'
  }
  if (primary === 'Marksman') return 'DPS sostenido y escalado en peleas'
  if (primary === 'Support') return 'Utilidad, escudos y protección de equipo'
  if (primary === 'Mage') return 'Daño mágico en área y control de zona'
  return primaryRole === 'jungle'
    ? 'Escaramuzas tempranas y control de objetivos'
    : 'Presión en duelos 1v1 y líneas laterales'
}

function buildGeneratedRunePage(
  raw: RawDDragonChampion,
  primaryRole: Role,
  damageType: DamageType
): RunePage {
  const mainTag = raw.tags[0]
  const h = hashUnit(`rune:${raw.id}`)

  // Summoner spells by role
  let summonerSpellIds: [string, string] = ['SummonerFlash', 'SummonerTeleport']
  let summonerSpells: [string, string] = ['Destello', 'Teleportar']

  if (primaryRole === 'jungle') {
    summonerSpellIds = ['SummonerFlash', 'SummonerSmite']
    summonerSpells = ['Destello', 'Aplastar']
  } else if (primaryRole === 'adc') {
    summonerSpellIds = ['SummonerFlash', 'SummonerBarrier']
    summonerSpells = ['Destello', 'Barrera']
  } else if (primaryRole === 'support') {
    const useExhaust = mainTag === 'Support' && !raw.tags.includes('Tank')
    summonerSpellIds = useExhaust
      ? ['SummonerFlash', 'SummonerExhaust']
      : ['SummonerFlash', 'SummonerDot']
    summonerSpells = useExhaust
      ? ['Destello', 'Extenuación']
      : ['Destello', 'Prender']
  } else if (primaryRole === 'mid') {
    const useIgnite = mainTag === 'Assassin' || h > 0.55
    summonerSpellIds = useIgnite
      ? ['SummonerFlash', 'SummonerDot']
      : ['SummonerFlash', 'SummonerTeleport']
    summonerSpells = useIgnite
      ? ['Destello', 'Prender']
      : ['Destello', 'Teleportar']
  }

  // Archetype rune templates with verified 16.24.1 numeric IDs
  if (mainTag === 'Marksman') {
    const lethal = h < 0.5
    return {
      primaryTree: 'precision',
      keystoneId: lethal ? 8008 : 8005,
      keystone: lethal ? 'Compás letal' : 'Ataque intensificado',
      keystoneDesc: lethal
        ? `Maximiza el DPS sostenido de ${raw.name} en intercambios largos y peleas 5v5.`
        : `Amplifica el daño de ráfaga de ${raw.name} en trades cortos de tres golpes.`,
      primaryRuneIds: [8009, 9103, 8017],
      primaryRunes: ['Claridad mental', 'Leyenda: Linaje', 'Derribado'],
      secondaryTree: 'inspiration',
      secondaryRuneIds: [8304, 8345],
      secondaryRunes: ['Calzado mágico', 'Entrega de galletas'],
      shardIds: ['attack_speed', 'adaptive', 'health_scaling'],
      shards: ['Velocidad de Ataque', 'Fuerza Adaptable', 'Vida Escalable'],
      summonerSpellIds,
      summonerSpells,
      skillOrder: 'Q > W > E',
      playstyleNote: `Mantén tu rango máximo en peleas de equipo y aprovecha los picos de 2 y 3 objetos con ${raw.name}.`,
    }
  }

  if (mainTag === 'Assassin') {
    const harvest = primaryRole === 'jungle'
    return {
      primaryTree: 'domination',
      keystoneId: harvest ? 8128 : 8112,
      keystone: harvest ? 'Cosecha oscura' : 'Electrocutar',
      keystoneDesc: harvest
        ? `Escala el daño de remate de ${raw.name} en ganks y escaramuzas repetidas.`
        : `Potencia el combo de ráfaga de ${raw.name} para presionar a objetivos frágiles.`,
      primaryRuneIds: [8143, 8140, 8106],
      primaryRunes: ['Impacto repentino', 'Recuerdo macabro', 'Cazador definitivo'],
      secondaryTree: 'sorcery',
      secondaryRuneIds: [8210, 8237],
      secondaryRunes: ['Trascendencia', 'Piroláser'],
      shardIds: ['adaptive', 'adaptive', 'health_scaling'],
      shards: ['Fuerza Adaptable', 'Fuerza Adaptable', 'Vida Escalable'],
      summonerSpellIds,
      summonerSpells,
      skillOrder: 'Q > E > W',
      playstyleNote: `Busca flanqueos sin visión y reserva tus enfriamientos para borrar al carry enemigo prioritario.`,
    }
  }

  if (mainTag === 'Tank' && !raw.tags.includes('Fighter')) {
    const grasp = primaryRole === 'top'
    return {
      primaryTree: 'resolve',
      keystoneId: grasp ? 8437 : 8439,
      keystone: grasp ? 'Garras del inmortal' : 'Reverberacción',
      keystoneDesc: grasp
        ? `Asegura trades favorables en fase de líneas mientras escala la vida máxima de ${raw.name}.`
        : `Otorga resistencias instantáneas al iniciar peleas con el control de masas de ${raw.name}.`,
      primaryRuneIds: [grasp ? 8446 : 8463, 8473, 8451],
      primaryRunes: [grasp ? 'Demoler' : 'Fuente de vida', 'Revestimiento de huesos', 'Sobrecrecimiento'],
      secondaryTree: 'inspiration',
      secondaryRuneIds: [8345, 8347],
      secondaryRunes: ['Entrega de galletas', 'Perspicacia cósmica'],
      shardIds: ['ability_haste', 'health_scaling', 'health_scaling'],
      shards: ['Aceleración de Habilidad', 'Vida Escalable', 'Vida Escalable'],
      summonerSpellIds,
      summonerSpells,
      skillOrder: 'Q > W > E',
      playstyleNote: `Controla el espacio en objetivos neutrales y protege a tus carries si el equipo rival tiene asesinos.`,
    }
  }

  if (mainTag === 'Support') {
    const guardian = h > 0.65
    return guardian
      ? {
          primaryTree: 'resolve',
          keystoneId: 8465,
          keystone: 'Protector',
          keystoneDesc: `Absorbe el daño de entrada enemigo para salvar a tu ADC junto a las utilidades de ${raw.name}.`,
          primaryRuneIds: [8463, 8473, 8453],
          primaryRunes: ['Fuente de vida', 'Revestimiento de huesos', 'Revitalizar'],
          secondaryTree: 'inspiration',
          secondaryRuneIds: [8345, 8347],
          secondaryRunes: ['Entrega de galletas', 'Perspicacia cósmica'],
          shardIds: ['ability_haste', 'adaptive', 'health_scaling'],
          shards: ['Aceleración de Habilidad', 'Fuerza Adaptable', 'Vida Escalable'],
          summonerSpellIds,
          summonerSpells,
          skillOrder: 'E > W > Q',
          playstyleNote: `Juega cerca de tu tirador para activar Protector y maximizar la supervivencia en botlane.`,
        }
      : {
          primaryTree: 'sorcery',
          keystoneId: 8214,
          keystone: 'Invocar a Aery',
          keystoneDesc: `Refuerza tanto el hostigamiento temprano como los escudos y mejoras de ${raw.name}.`,
          primaryRuneIds: [8226, 8210, 8237],
          primaryRunes: ['Banda de maná', 'Trascendencia', 'Piroláser'],
          secondaryTree: 'resolve',
          secondaryRuneIds: [8463, 8453],
          secondaryRunes: ['Fuente de vida', 'Revitalizar'],
          shardIds: ['ability_haste', 'adaptive', 'health_scaling'],
          shards: ['Aceleración de Habilidad', 'Fuerza Adaptable', 'Vida Escalable'],
          summonerSpellIds,
          summonerSpells,
          skillOrder: 'W > E > Q',
          playstyleNote: `Desgasta en los primeros niveles y controla la visión alrededor de dragones con prioridad de línea.`,
        }
  }

  if (mainTag === 'Mage') {
    const comet = h < 0.65
    return {
      primaryTree: 'sorcery',
      keystoneId: comet ? 8229 : 8214,
      keystone: comet ? 'Cometa arcano' : 'Invocar a Aery',
      keystoneDesc: comet
        ? `Aumenta el desgaste a distancia de ${raw.name} cada vez que conectas tu habilidad principal.`
        : `Da presión constante en intercambios frecuentes de fase de líneas con ${raw.name}.`,
      primaryRuneIds: [8226, 8210, 8237],
      primaryRunes: ['Banda de maná', 'Trascendencia', 'Piroláser'],
      secondaryTree: 'inspiration',
      secondaryRuneIds: [8345, 8347],
      secondaryRunes: ['Entrega de galletas', 'Perspicacia cósmica'],
      shardIds: ['ability_haste', 'adaptive', 'health_scaling'],
      shards: ['Aceleración de Habilidad', 'Fuerza Adaptable', 'Vida Escalable'],
      summonerSpellIds,
      summonerSpells,
      skillOrder: 'Q > E > W',
      playstyleNote: `Gestiona tu maná en línea, empuja oleadas antes de rotar y controla las entradas a los objetivos.`,
    }
  }

  // Default Fighter / Bruiser
  const usesAttackSpeed = damageType === 'AD' || damageType === 'Híbrido'
  return {
    primaryTree: 'precision',
    keystoneId: 8010,
    keystone: 'Conquistador',
    keystoneDesc: `Excelente para peleas prolongadas, acumulando daño adaptable y curación con ${raw.name}.`,
    primaryRuneIds: [9111, usesAttackSpeed ? 9104 : 9105, 8299],
    primaryRunes: ['Triunfo', usesAttackSpeed ? 'Leyenda: Presteza' : 'Leyenda: Velocidad', 'Último esfuerzo'],
    secondaryTree: 'resolve',
    secondaryRuneIds: [8473, 8451],
    secondaryRunes: ['Revestimiento de huesos', 'Sobrecrecimiento'],
    shardIds: [usesAttackSpeed ? 'attack_speed' : 'ability_haste', 'adaptive', 'health_scaling'],
    shards: [
      usesAttackSpeed ? 'Velocidad de Ataque' : 'Aceleración de Habilidad',
      'Fuerza Adaptable',
      'Vida Escalable',
    ],
    summonerSpellIds,
    summonerSpells,
    skillOrder: 'Q > E > W',
    playstyleNote: `Aprovecha tus picos de poder en escaramuzas y presiona las líneas laterales cuando tengas ventaja.`,
  }
}

function generateCountersForChampion(
  champ: Champion,
  allChampions: Champion[]
): [CounterInfo, CounterInfo, CounterInfo] {
  const sameRolePool = allChampions.filter(
    (other) => other.id !== champ.id && other.roles.includes(champ.primaryRole)
  )

  // Score every lane opponent as a coherent counter to `champ`
  const ranked = sameRolePool
    .map((candidate) => {
      let fit = hashUnit(`cnt:${champ.id}:${candidate.id}`) * 10
      let reason = `Tiene ventaja en fase de líneas frente a ${champ.name} y escala con mayor impacto en peleas de equipo.`

      if (champ.tags.includes('dash') && candidate.tags.includes('anti-dash')) {
        fit += 28
        reason = `Corta directamente la movilidad de ${champ.name} y castiga sus intentos de entrada o escape.`
      } else if (champ.damageType === 'AD' && candidate.tags.includes('anti-ad')) {
        fit += 24
        reason = `Su escalado de armadura y aguante neutralizan el daño físico de ${champ.name}.`
      } else if (champ.damageType === 'AP' && candidate.tags.includes('anti-ap')) {
        fit += 24
        reason = `Sus resistencias y escudos mágicos absorben el burst de ${champ.name} y le quitan presión.`
      } else if (champ.tags.includes('tank') && candidate.tags.includes('anti-tank')) {
        fit += 26
        reason = `Derrite la línea frontal de ${champ.name} con daño porcentual o verdadero en peleas extendidas.`
      } else if (champ.tags.includes('assassin') && candidate.tags.includes('anti-assassin')) {
        fit += 25
        reason = `Anula el burst de ${champ.name} con control de masas y herramientas defensivas clave.`
      } else if (champ.tags.includes('enchanter') && candidate.tags.includes('engage')) {
        fit += 22
        reason = `Castiga la fragilidad de ${champ.name} forzando all-ins tempranos antes de que pueda escalar.`
      } else if (champ.tags.includes('engage') && candidate.tags.includes('cc-heavy')) {
        fit += 16
        reason = `Responde a las iniciaciones de ${champ.name} con contra-iniciación y control de masas superior.`
      } else if (champ.tags.includes('hypercarry') && candidate.tags.includes('early-game')) {
        fit += 18
        reason = `Presiona a ${champ.name} desde los primeros niveles para frenar su escalado y sacar ventaja temprana.`
      } else if (champ.tags.includes('bruiser') && candidate.tags.includes('poke')) {
        fit += 16
        reason = `Desgasta a ${champ.name} fuera de su rango de combate y evita intercambios cuerpo a cuerpo.`
      }

      if (candidate.primaryRole === champ.primaryRole) fit += 6

      return { candidate, fit, reason }
    })
    .sort((a, b) => b.fit - a.fit)
    .slice(0, 3)

  const entries: CounterInfo[] = ranked.map((item, idx) => {
    const h = hashUnit(`wr:${champ.id}:${item.candidate.id}`)
    const delta = Number((3.6 - idx * 0.8 + h * 1.1).toFixed(1))
    const winRate = Number(Math.min(56.8, Math.max(51.4, 51.8 + delta * 0.85)).toFixed(1))
    const difficulty: CounterInfo['difficulty'] =
      item.candidate.difficulty === 'Baja'
        ? 'Fácil'
        : item.candidate.difficulty === 'Media'
          ? 'Media'
          : 'Alta'

    return {
      championId: item.candidate.id,
      winRate,
      delta,
      difficulty,
      reason: item.reason,
    }
  })

  // Guarantee tuple of 3 even in tiny fallback pools
  while (entries.length < 3) {
    const fallback = allChampions.find(
      (c) => c.id !== champ.id && !entries.some((e) => e.championId === c.id)
    )
    if (!fallback) break
    entries.push({
      championId: fallback.id,
      winRate: 52.1,
      delta: 1.4,
      difficulty: 'Media',
      reason: `Ofrece un enfrentamiento sólido y consistente frente a ${champ.name}.`,
    })
  }

  return [entries[0], entries[1], entries[2]]
}

function resolveRuneNames(
  runes: RunePage,
  runesById: Record<number, DDragonRuneItem>,
  spellsById: Record<string, DDragonSummonerSpell & { iconUrl: string }>
): RunePage {
  const keystoneObj = runesById[runes.keystoneId]
  return {
    ...runes,
    keystone: keystoneObj?.name ?? runes.keystone,
    primaryRunes: [
      runesById[runes.primaryRuneIds[0]]?.name ?? runes.primaryRunes[0],
      runesById[runes.primaryRuneIds[1]]?.name ?? runes.primaryRunes[1],
      runesById[runes.primaryRuneIds[2]]?.name ?? runes.primaryRunes[2],
    ],
    secondaryRunes: [
      runesById[runes.secondaryRuneIds[0]]?.name ?? runes.secondaryRunes[0],
      runesById[runes.secondaryRuneIds[1]]?.name ?? runes.secondaryRunes[1],
    ],
    summonerSpells: [
      spellsById[runes.summonerSpellIds[0]]?.name ?? runes.summonerSpells[0],
      spellsById[runes.summonerSpellIds[1]]?.name ?? runes.summonerSpells[1],
    ],
  }
}

export function createFallbackAssets(): DDragonAssets {
  return {
    version: FALLBACK_DDRAGON_VERSION,
    isLive: false,
    champions: CURATED_CHAMPIONS,
    championsById: CURATED_CHAMPIONS_BY_ID,
    championsByKey: CURATED_CHAMPIONS_BY_KEY,
    runeTreesByKey: {} as Record<RuneTreeId, DDragonRuneTree>,
    runesById: {},
    summonerSpellsById: {},
    itemsById: {},
  }
}

interface CachedPayload {
  version: string
  championsRaw: Record<string, RawDDragonChampion>
  runesRaw: DDragonRuneTree[]
  spellsRaw: Record<string, DDragonSummonerSpell>
  itemsRaw: Record<string, RawDDragonItem>
}

function buildAssetsFromPayload(payload: CachedPayload): DDragonAssets {
  const { version, championsRaw, runesRaw, spellsRaw, itemsRaw } = payload

  const runeTreesByKey = {} as Record<RuneTreeId, DDragonRuneTree>
  const runesById: Record<number, DDragonRuneItem> = {}
  const treeKeyMap: Record<string, RuneTreeId> = {
    Precision: 'precision',
    Domination: 'domination',
    Sorcery: 'sorcery',
    Resolve: 'resolve',
    Inspiration: 'inspiration',
  }

  for (const tree of runesRaw) {
    const mappedKey = treeKeyMap[tree.key]
    if (mappedKey) runeTreesByKey[mappedKey] = tree
    for (const slot of tree.slots) {
      for (const r of slot.runes) {
        runesById[r.id] = r
      }
    }
  }

  const summonerSpellsById: Record<string, DDragonSummonerSpell & { iconUrl: string }> = {}
  for (const spell of Object.values(spellsRaw)) {
    summonerSpellsById[spell.id] = {
      ...spell,
      iconUrl: getSummonerSpellIconUrl(spell.id, version),
    }
  }

  const itemsById: Record<string, DDragonItem> = {}
  if (itemsRaw) {
    for (const [itemId, rawItem] of Object.entries(itemsRaw)) {
      itemsById[itemId] = {
        id: itemId,
        name: rawItem.name,
        plaintext: rawItem.plaintext || '',
        gold: rawItem.gold?.total ?? 0,
        tags: Array.isArray(rawItem.tags) ? rawItem.tags : [],
        iconUrl: getItemIconUrl(itemId, version),
      }
    }
  }

  // Step 1: Build base champion array (curated enriched with live Data Dragon metadata + generated for all others)
  const placeholderCounters: [CounterInfo, CounterInfo, CounterInfo] = [
    { championId: 'ahri', winRate: 52, delta: 1.5, difficulty: 'Media', reason: '' },
    { championId: 'galio', winRate: 51.5, delta: 1.2, difficulty: 'Fácil', reason: '' },
    { championId: 'vex', winRate: 51.2, delta: 1.0, difficulty: 'Fácil', reason: '' },
  ]

  const needsGeneratedCounters = new Set<string>()

  const champions: Champion[] = Object.values(championsRaw)
    .map((raw): Champion => {
      const id = raw.id.toLowerCase()
      const iconUrl = `${DDRAGON_CDN_BASE}/${version}/img/champion/${raw.image.full}`
      const curated = CURATED_CHAMPIONS_BY_ID[id]

      if (curated) {
        return {
          ...curated,
          numericKey: Number(raw.key) || curated.numericKey,
          name: raw.name,
          title: capitalizeTitle(raw.title),
          ddragonKey: raw.id,
          iconUrl,
          riotTags: raw.tags,
          runes: resolveRuneNames(curated.runes, runesById, summonerSpellsById),
        }
      }

      needsGeneratedCounters.add(id)
      const roles = inferRolesFromRiotTags(id, raw.tags)
      const primaryRole = roles[0]
      const damageType = inferDamageType(raw)
      const tags = inferPlaystyleTags(raw, primaryRole, damageType)

      // Deterministic realistic meta stats
      const hWr = hashUnit(`wr:${id}`)
      const hPr = hashUnit(`pr:${id}`)
      const hBr = hashUnit(`br:${id}`)
      const winRate = Number((48.6 + hWr * 4.8).toFixed(1))
      const pickRate = Number((1.8 + hPr * 11.4).toFixed(1))
      const banRate = Number((0.9 + hBr * 16.5).toFixed(1))
      const tier: Tier =
        winRate >= 52.6 ? 'S+' : winRate >= 51.3 ? 'S' : winRate >= 49.9 ? 'A' : 'B'

      const generatedRunes = buildGeneratedRunePage(raw, primaryRole, damageType)

      return {
        id,
        numericKey: Number(raw.key) || 0,
        name: raw.name,
        title: capitalizeTitle(raw.title),
        ddragonKey: raw.id,
        iconUrl,
        riotTags: raw.tags,
        roles,
        primaryRole,
        tier,
        winRate,
        pickRate,
        banRate,
        damageType,
        difficulty: inferDifficulty(raw.info.difficulty),
        tags,
        threatLabel: inferThreatLabel(raw, primaryRole),
        counters: placeholderCounters,
        runes: resolveRuneNames(generatedRunes, runesById, summonerSpellsById),
      }
    })
    .sort((a, b) => a.name.localeCompare(b.name, 'es'))

  // Step 2: Populate coherent lane counters for every non-curated champion using the full 160+ roster
  for (const champ of champions) {
    if (needsGeneratedCounters.has(champ.id)) {
      champ.counters = generateCountersForChampion(champ, champions)
    }
  }

  const championsById: Record<string, Champion> = Object.fromEntries(
    champions.map((c) => [c.id, c])
  )

  const championsByKey: Record<number, Champion> = Object.fromEntries(
    champions.filter((c) => c.numericKey > 0).map((c) => [c.numericKey, c])
  )

  return {
    version,
    isLive: true,
    champions,
    championsById,
    championsByKey,
    runeTreesByKey,
    runesById,
    summonerSpellsById,
    itemsById,
  }
}

export async function loadDataDragonAssets(): Promise<DDragonAssets> {
  const verRes = await fetch(VERSIONS_URL)
  if (!verRes.ok) throw new Error(`No se pudo obtener la versión de Data Dragon (${verRes.status})`)
  const versions = (await verRes.json()) as string[]
  const latestVersion = versions[0] || FALLBACK_DDRAGON_VERSION

  try {
    const cachedStr = sessionStorage.getItem(CACHE_KEY)
    if (cachedStr) {
      const parsed = JSON.parse(cachedStr) as CachedPayload
      if (
        parsed.version === latestVersion &&
        parsed.championsRaw &&
        parsed.runesRaw &&
        parsed.spellsRaw &&
        parsed.itemsRaw
      ) {
        return buildAssetsFromPayload(parsed)
      }
    }
  } catch {
    // Ignore storage access errors
  }

  const [champRes, runesRes, spellsRes, itemsRes] = await Promise.all([
    fetch(`${DDRAGON_CDN_BASE}/${latestVersion}/data/es_ES/champion.json`),
    fetch(`${DDRAGON_CDN_BASE}/${latestVersion}/data/es_ES/runesReforged.json`),
    fetch(`${DDRAGON_CDN_BASE}/${latestVersion}/data/es_ES/summoner.json`),
    fetch(`${DDRAGON_CDN_BASE}/${latestVersion}/data/es_ES/item.json`),
  ])

  if (!champRes.ok || !runesRes.ok || !spellsRes.ok || !itemsRes.ok) {
    throw new Error('Error al descargar datos oficiales desde Riot Data Dragon')
  }

  const [champJson, runesRaw, spellsJson, itemsJson] = await Promise.all([
    champRes.json() as Promise<{ data: Record<string, RawDDragonChampion> }>,
    runesRes.json() as Promise<DDragonRuneTree[]>,
    spellsRes.json() as Promise<{ data: Record<string, DDragonSummonerSpell> }>,
    itemsRes.json() as Promise<{ data: Record<string, RawDDragonItem> }>,
  ])

  // Compact itemsRaw before caching to keep sessionStorage lightweight (<200KB)
  const compactItems: Record<string, RawDDragonItem> = {}
  for (const [id, item] of Object.entries(itemsJson.data)) {
    compactItems[id] = {
      name: item.name,
      plaintext: item.plaintext,
      gold: { total: item.gold?.total ?? 0 },
      tags: Array.isArray(item.tags) ? item.tags : [],
    }
  }

  const payload: CachedPayload = {
    version: latestVersion,
    championsRaw: champJson.data,
    runesRaw,
    spellsRaw: spellsJson.data,
    itemsRaw: compactItems,
  }

  try {
    sessionStorage.setItem(CACHE_KEY, JSON.stringify(payload))
  } catch {
    // Ignore storage quota errors
  }

  return buildAssetsFromPayload(payload)
}

export function getChampionAvatarFallbackUrl(champ: Champion, version: string): string {
  return champ.iconUrl || getChampionAvatarUrl(champ.ddragonKey, version)
}
