import { STAT_SHARDS } from '../data/constants'
import type {
  Champion,
  ChampionLiveMeta,
  DDragonAssets,
  LaneStrategy,
  PhaseEdge,
  RunePage,
  RunePageVariant,
  SkillGuide,
} from '../types/lol'

type BasicSkill = 'Q' | 'W' | 'E'

function parseBasicSkillOrder(skillOrder: string): [BasicSkill, BasicSkill, BasicSkill] {
  const letters = skillOrder
    .toUpperCase()
    .split(/[^QWE]+/)
    .filter((k): k is BasicSkill => k === 'Q' || k === 'W' || k === 'E')

  const unique: BasicSkill[] = []
  for (const l of letters) {
    if (!unique.includes(l)) unique.push(l)
  }
  for (const fallback of ['Q', 'W', 'E'] as BasicSkill[]) {
    if (!unique.includes(fallback)) unique.push(fallback)
  }
  return [unique[0], unique[1], unique[2]]
}

/**
 * Generates an adapted 1-3 skill opening and R > max order tailored to the enemy laner,
 * prioritizing real live meta skill mastery data when available.
 */
export function buildSkillGuide(
  myChampion: Champion,
  laneOpponent: Champion | null,
  liveMeta?: ChampionLiveMeta | null
): SkillGuide {
  const realSkill = liveMeta?.skillOrder
  const [first, second, third] = realSkill
    ? (realSkill.maxOrder.slice(1, 4) as [BasicSkill, BasicSkill, BasicSkill])
    : parseBasicSkillOrder(myChampion.runes.skillOrder)

  const defaultLevels = realSkill
    ? realSkill.firstThreeLevels
    : ([first, second, third] as [BasicSkill, BasicSkill, BasicSkill])

  // Default blind / general skill plan
  if (!laneOpponent) {
    return {
      firstThreeLevels: defaultLevels,
      maxOrder: ['R', first, second, third],
      adaptationTag: realSkill
        ? `Meta real (${realSkill.pickRate.toFixed(0)}% PR)`
        : 'Orden estándar',
      reason: realSkill
        ? `Orden más efectivo del parche actual (${realSkill.pickRate.toFixed(1)}% de partidas): maximiza ${first} seguido de ${second} para tu mayor pico de poder.`
        : `Maximiza ${first} primero para asegurar tu daño principal y limpieza de oleadas, seguido de ${second} para enfriamientos en escaramuzas.`,
    }
  }

  const enemyIsPoke =
    laneOpponent.tags.includes('poke') ||
    (laneOpponent.tags.includes('mage') && !myChampion.tags.includes('mage'))
  const enemyIsAssassinOrBurst =
    laneOpponent.tags.includes('assassin') || laneOpponent.tags.includes('early-game')
  const enemyIsTank =
    laneOpponent.tags.includes('tank') || laneOpponent.damageType === 'Tanque'
  const enemyIsDashOrEngage =
    laneOpponent.tags.includes('dash') || laneOpponent.tags.includes('engage')

  // Identify likely defensive/utility/mobility skill (usually W or E when Q is primary damage)
  const utilitySkill: BasicSkill =
    first === 'Q' ? (third === 'W' || third === 'E' ? third : second) : second
  const otherSkill: BasicSkill = (['Q', 'W', 'E'] as BasicSkill[]).find(
    (s) => s !== first && s !== utilitySkill
  )!

  if (enemyIsAssassinOrBurst) {
    return {
      firstThreeLevels: [first, utilitySkill, otherSkill],
      maxOrder: ['R', first, second, third],
      adaptationTag: `Anti-Burst vs ${laneOpponent.name}`,
      reason: `Desbloquea ${utilitySkill} al nivel 2 para responder al all-in temprano de ${laneOpponent.name} con movilidad, escudo o CC antes del nivel 3.`,
    }
  }

  if (enemyIsPoke) {
    return {
      firstThreeLevels: [first, utilitySkill, otherSkill],
      maxOrder: ['R', first, second, third],
      adaptationTag: `Anti-Poke vs ${laneOpponent.name}`,
      reason: `Desbloquea ${utilitySkill} al nivel 2 para mitigar el desgaste constante de ${laneOpponent.name}, manteniendo el maxeo principal R > ${first} > ${second} > ${third}.`,
    }
  }

  if (enemyIsTank) {
    return {
      firstThreeLevels: defaultLevels,
      maxOrder: ['R', first, second, third],
      adaptationTag: `Daño sostenido vs ${laneOpponent.name}`,
      reason: `Frente a la alta resistencia de ${laneOpponent.name}, mantén el maxeo ${first} → ${second} para maximizar el DPS sostenido y la presión sobre la oleada.`,
    }
  }

  if (enemyIsDashOrEngage) {
    return {
      firstThreeLevels: [first, utilitySkill, otherSkill],
      maxOrder: ['R', first, second, third],
      adaptationTag: `Control vs ${laneOpponent.name}`,
      reason: `Asegura ${utilitySkill} al nivel 2 para frenar los desplazamientos e iniciaciones de ${laneOpponent.name} y proteger tus intercambios.`,
    }
  }

  return {
    firstThreeLevels: defaultLevels,
    maxOrder: ['R', first, second, third],
    adaptationTag: realSkill
      ? `Meta real (${realSkill.pickRate.toFixed(0)}% PR)`
      : `Estándar vs ${laneOpponent.name}`,
    reason: `Mantén el maxeo óptimo del parche (${first} → ${second}) para dominar los trades y llegar con el mejor pico de poder al juego medio.`,
  }
}

/**
 * Generates post-pick laning strategy (My Champion vs Enemy Laner)
 */
export function buildLaneStrategy(
  myChampion: Champion,
  laneOpponent: Champion,
  liveMeta?: ChampionLiveMeta | null
): LaneStrategy {
  const iCounterEnemy = laneOpponent.counters.find(
    (c) => c.championId === myChampion.id
  )
  const enemyCountersMe = myChampion.counters.find(
    (c) => c.championId === laneOpponent.id
  )

  const verdict: LaneStrategy['verdict'] = iCounterEnemy
    ? 'Favorable'
    : enemyCountersMe
      ? 'Exigente'
      : 'Equilibrado'

  const myEarly =
    (myChampion.tags.includes('early-game') ? 2 : 0) +
    (myChampion.tags.includes('assassin') || myChampion.tags.includes('bruiser') ? 1 : 0) -
    (myChampion.tags.includes('hypercarry') ? 1 : 0)
  const enemyEarly =
    (laneOpponent.tags.includes('early-game') ? 2 : 0) +
    (laneOpponent.tags.includes('assassin') || laneOpponent.tags.includes('bruiser')
      ? 1
      : 0) -
    (laneOpponent.tags.includes('hypercarry') ? 1 : 0)

  const myLate =
    (myChampion.tags.includes('scaling') ? 2 : 0) +
    (myChampion.tags.includes('hypercarry') || myChampion.tags.includes('tank') ? 1 : 0)
  const enemyLate =
    (laneOpponent.tags.includes('scaling') ? 2 : 0) +
    (laneOpponent.tags.includes('hypercarry') || laneOpponent.tags.includes('tank')
      ? 1
      : 0)

  const scoreToEdge = (diff: number): PhaseEdge => {
    if (diff >= 1) return 'Ventaja'
    if (diff <= -1) return 'Desventaja'
    return 'Igualado'
  }

  const bias = iCounterEnemy ? 1 : enemyCountersMe ? -1 : 0
  const early = scoreToEdge(myEarly - enemyEarly + bias)
  const late = scoreToEdge(myLate - enemyLate + (iCounterEnemy ? 0.5 : 0))
  const mid: PhaseEdge = iCounterEnemy
    ? 'Ventaja'
    : enemyCountersMe
      ? 'Desventaja'
      : early === 'Ventaja' || late === 'Ventaja'
        ? 'Ventaja'
        : 'Igualado'

  // Determine recommended playstyle badge
  let playstyleBadge = 'Trades Cortos y Control'
  if (verdict === 'Favorable' && early === 'Ventaja') {
    playstyleBadge = 'Jugar Agresivo · All-in Nvl 2/3'
  } else if (verdict === 'Exigente' && late !== 'Desventaja') {
    playstyleBadge = 'Seguro / Escalar · Freeze cerca de torre'
  } else if (myChampion.tags.includes('poke')) {
    playstyleBadge = 'Poke y Desgaste a Rango'
  } else if (
    myChampion.tags.includes('engage') &&
    laneOpponent.tags.includes('enchanter')
  ) {
    playstyleBadge = 'All-in Temprano al Nivel 2'
  } else if (
    myChampion.tags.includes('anti-assassin') ||
    myChampion.tags.includes('anti-dash')
  ) {
    playstyleBadge = 'Contra-iniciación y Castigo'
  } else if (myChampion.tags.includes('scaling') && early === 'Desventaja') {
    playstyleBadge = 'Farmear Seguro y Escalar'
  }

  // Pick best rune variant for this lane opponent
  let recommendedRuneVariantId: RunePageVariant['id'] = 'standard'
  if (
    laneOpponent.tags.includes('tank') ||
    laneOpponent.damageType === 'Tanque' ||
    (laneOpponent.tags.includes('bruiser') && laneOpponent.tags.includes('healing'))
  ) {
    recommendedRuneVariantId = 'anti-tank'
  } else if (
    verdict === 'Exigente' ||
    laneOpponent.tags.includes('poke') ||
    laneOpponent.tags.includes('assassin')
  ) {
    recommendedRuneVariantId = 'defensive'
  }

  // Build 3 concrete tactical tips
  const tips: string[] = []
  if (iCounterEnemy) {
    tips.push(`Clave del match-up: ${iCounterEnemy.reason}`)
  } else if (enemyCountersMe) {
    tips.push(
      `Precaución ante ${laneOpponent.name}: ${enemyCountersMe.reason} Evita forzar trades sin visión de su jungla.`
    )
  } else {
    tips.push(
      `Respeta la amenaza principal de ${laneOpponent.name} (${laneOpponent.threatLabel.toLowerCase()}) y castiga cada vez que gaste su habilidad clave en la oleada.`
    )
  }

  if (early === 'Ventaja') {
    tips.push(
      `Consigue prioridad en las 2 primeras oleadas para subir a nivel 2 antes que ${laneOpponent.name} y forzar un trade o quemar su Destello.`
    )
  } else if (early === 'Desventaja') {
    tips.push(
      `Deja que ${laneOpponent.name} empuje las primeras oleadas hacia tu torre; prioriza mantener vida alta y farmear seguro hasta tu primer objeto.`
    )
  } else {
    tips.push(
      `Busca intercambios cortos cuando ${laneOpponent.name} dé un paso adelante para rematar un súbdito cañón y coordina con tu jungla.`
    )
  }

  if (laneOpponent.tags.includes('healing')) {
    tips.push(
      `Considera comprar Cortacuras temprano (800 oro) para reducir la curación sostenida de ${laneOpponent.name} en peleas largas.`
    )
  } else if (laneOpponent.tags.includes('assassin') || laneOpponent.tags.includes('dash')) {
    tips.push(
      `Coloca guardianes profundos en el río y avisa con señales en cuanto ${laneOpponent.name} desaparezca para evitar que consiga ventaja en otras líneas.`
    )
  } else if (laneOpponent.tags.includes('tank')) {
    tips.push(
      `Construye penetración de armadura/magia como 2.º o 3.º objeto y aprovecha la prioridad de oleada para rotar a objetivos neutrales.`
    )
  } else {
    tips.push(
      `Aprovecha tu ventana de poder en el juego medio (${myChampion.runes.playstyleNote.charAt(0).toLowerCase()}${myChampion.runes.playstyleNote.slice(1)})`
    )
  }

  return {
    verdict,
    playstyleBadge,
    phases: { early, mid, late },
    tips: tips.slice(0, 3),
    recommendedRuneVariantId,
    skillGuide: buildSkillGuide(myChampion, laneOpponent, liveMeta),
  }
}

function hydrateRuneNames(page: RunePage, assets: DDragonAssets): RunePage {
  const keystoneObj = assets.runesById[page.keystoneId]
  return {
    ...page,
    keystone: keystoneObj?.name ?? page.keystone,
    primaryRunes: [
      assets.runesById[page.primaryRuneIds[0]]?.name ?? page.primaryRunes[0],
      assets.runesById[page.primaryRuneIds[1]]?.name ?? page.primaryRunes[1],
      assets.runesById[page.primaryRuneIds[2]]?.name ?? page.primaryRunes[2],
    ],
    secondaryRunes: [
      assets.runesById[page.secondaryRuneIds[0]]?.name ?? page.secondaryRunes[0],
      assets.runesById[page.secondaryRuneIds[1]]?.name ?? page.secondaryRunes[1],
    ],
    summonerSpells: [
      assets.summonerSpellsById[page.summonerSpellIds[0]]?.name ??
        page.summonerSpells[0],
      assets.summonerSpellsById[page.summonerSpellIds[1]]?.name ??
        page.summonerSpells[1],
    ],
  }
}

/**
 * Produces 3 distinct, real LCU-compatible rune page variants for any champion,
 * hydrating with real live OP.GG rune pages when available!
 */
export function buildRuneVariants(
  champion: Champion,
  assets: DDragonAssets,
  liveMeta?: ChampionLiveMeta | null
): [RunePageVariant, RunePageVariant, RunePageVariant] {
  const realRune0 = liveMeta?.runePages?.[0] ?? null
  const realRune1 = liveMeta?.runePages?.[1] ?? null
  const realSkillStr = liveMeta?.skillOrder?.shortOrder ?? champion.runes.skillOrder
  const realSpells = liveMeta?.summonerSpellIds ?? champion.runes.summonerSpellIds

  const metaToRunePage = (
    opt: NonNullable<typeof realRune0>,
    fallbackBase: RunePage,
    note: string
  ): RunePage => ({
    ...fallbackBase,
    primaryTree: opt.primaryTree,
    keystoneId: opt.keystoneId,
    keystone: assets.runesById[opt.keystoneId]?.name ?? fallbackBase.keystone,
    keystoneDesc: note,
    primaryRuneIds: opt.primaryRuneIds,
    secondaryTree: opt.secondaryTree,
    secondaryRuneIds: opt.secondaryRuneIds,
    shardIds: opt.shardIds,
    shards: [
      STAT_SHARDS[opt.shardIds[0]]?.name ?? opt.shardIds[0],
      STAT_SHARDS[opt.shardIds[1]]?.name ?? opt.shardIds[1],
      STAT_SHARDS[opt.shardIds[2]]?.name ?? opt.shardIds[2],
    ],
    summonerSpellIds: realSpells,
    skillOrder: realSkillStr,
  })

  const base = realRune0
    ? metaToRunePage(
        realRune0,
        champion.runes,
        `Configuración #1 real del parche (${realRune0.winRate.toFixed(1)}% WR en ${realRune0.play.toLocaleString('es-ES')} partidas).`
      )
    : { ...champion.runes, skillOrder: realSkillStr, summonerSpellIds: realSpells }

  const isFighter = champion.riotTags.includes('Fighter')
  const isTank = !isFighter && (champion.damageType === 'Tanque' || champion.riotTags[0] === 'Tank')
  const isMage =
    !isTank && (champion.damageType === 'AP' || (!isFighter && champion.riotTags.includes('Mage')))
  const isMarksman = champion.riotTags.includes('Marksman')
  const isSupport = champion.primaryRole === 'support'
  const isJungle = champion.primaryRole === 'jungle'

  // Variant 1: Real Meta #1 / Standard
  const standardLabel = realRune0
    ? `Meta #1 · ${assets.runesById[realRune0.keystoneId]?.name ?? 'Principal'}`
    : champion.tags.includes('assassin')
      ? 'Estándar / Burst'
      : isMarksman
        ? 'Estándar / Carry'
        : isTank
          ? 'Estándar / Línea Frontal'
          : isSupport
            ? 'Estándar / Utilidad'
            : 'Estándar / Meta'

  const standardVariant: RunePageVariant = {
    id: 'standard',
    label: standardLabel,
    shortLabel: realRune0 ? 'Meta #1' : 'Estándar',
    whenToPick: realRune0
      ? `Página más jugada en el meta actual (${realRune0.pickRate.toFixed(1)}% PR · ${realRune0.winRate.toFixed(1)}% WR). Recomendada por defecto para ${champion.name}.`
      : `Configuración más fiable en la mayoría de partidas con ${champion.name}. Ideal contra composiciones equilibradas.`,
    page: hydrateRuneNames(base, assets),
  }

  // Variant 2: Anti-Tank / DPS / Sustained Damage
  let antiTankPage: RunePage
  let antiTankLabel = 'Contra Tanques / DPS'
  let antiTankWhen =
    'Elígela cuando el equipo enemigo tenga 2 o más tanques/luchadores con mucha vida y peleas prolongadas.'

  if (realRune1) {
    const altKeystoneName = assets.runesById[realRune1.keystoneId]?.name ?? 'Alternativa'
    antiTankLabel = `Meta #2 · ${altKeystoneName}`
    antiTankWhen = `Segunda página más popular del parche (${realRune1.pickRate.toFixed(1)}% PR · ${realRune1.winRate.toFixed(1)}% WR). Ideal como alternativa según tu estilo o rival.`
    antiTankPage = metaToRunePage(
      realRune1,
      base,
      `Opción alternativa del meta actual (${realRune1.winRate.toFixed(1)}% WR en ${realRune1.play.toLocaleString('es-ES')} partidas).`
    )
  } else if (isMarksman) {
    antiTankPage = {
      ...base,
      primaryTree: 'precision',
      keystoneId: 8008,
      keystone: 'Compás letal',
      keystoneDesc:
        'Aumenta tu velocidad de ataque sostenida para derretir líneas frontales con mucha vida y armadura.',
      primaryRuneIds: [8009, 9104, 8017],
      primaryRunes: ['Claridad mental', 'Leyenda: Presteza', 'Derribado'],
      secondaryTree: 'sorcery',
      secondaryRuneIds: [8233, 8236],
      secondaryRunes: ['Concentración absoluta', 'Se avecina tormenta'],
      shardIds: ['attack_speed', 'adaptive', 'health_scaling'],
      shards: ['Velocidad de Ataque', 'Fuerza Adaptable', 'Vida Escalable'],
      playstyleNote:
        'Prioriza objetos de penetración de armadura/velocidad de ataque y golpea siempre al objetivo más cercano seguro.',
    }
  } else if (isSupport && !isTank) {
    antiTankLabel = 'Agresiva / Poke'
    antiTankWhen =
      'Úsala contra líneas pasivas o de corto alcance donde puedas dominar el desgaste temprano y ganar placas.'
    antiTankPage = {
      ...base,
      primaryTree: 'sorcery',
      keystoneId: 8229,
      keystone: 'Cometa arcano',
      keystoneDesc:
        'Maximiza el daño de hostigamiento en línea cada vez que impactas tus habilidades de control o poke.',
      primaryRuneIds: [8226, 8210, 8237],
      primaryRunes: ['Banda de maná', 'Trascendencia', 'Piroláser'],
      secondaryTree: 'domination',
      secondaryRuneIds: [8126, 8106],
      secondaryRunes: ['Golpe bajo', 'Cazador definitivo'],
      shardIds: ['ability_haste', 'adaptive', 'health_flat'],
      shards: ['Aceleración de Habilidad', 'Fuerza Adaptable', 'Vida Fija'],
      summonerSpellIds: ['SummonerFlash', 'SummonerDot'],
      summonerSpells: ['Destello', 'Prender'],
      playstyleNote:
        'Presiona al ADC enemigo en cada último golpe y busca ventaja de nivel 2 con Prender.',
    }
  } else if (isMage && !isTank) {
    antiTankPage = {
      ...base,
      primaryTree: 'sorcery',
      keystoneId: 8229,
      keystone: 'Cometa arcano',
      keystoneDesc:
        'Ofrece daño constante y reducción de enfriamiento en peleas largas contra rivales resistentes.',
      primaryRuneIds: [8226, 8210, 8236],
      primaryRunes: ['Banda de maná', 'Trascendencia', 'Se avecina tormenta'],
      secondaryTree: 'precision',
      secondaryRuneIds: [8009, 8017],
      secondaryRunes: ['Claridad mental', 'Derribado'],
      shardIds: ['ability_haste', 'adaptive', 'health_scaling'],
      shards: ['Aceleración de Habilidad', 'Fuerza Adaptable', 'Vida Escalable'],
      playstyleNote:
        'Combina esta página con objetos de quemadura porcentual (Liandry) y penetración mágica para fundir tanques.',
    }
  } else {
    // Fighters, Assassins, Bruisers, Tanks going Conquistador / DPS
    antiTankPage = {
      ...base,
      primaryTree: 'precision',
      keystoneId: 8010,
      keystone: 'Conquistador',
      keystoneDesc:
        'Sustenta tu vida y acumula fuerza adaptable en duelos largos donde el burst rápido no basta.',
      primaryRuneIds: [9111, 9104, 8017],
      primaryRunes: ['Triunfo', 'Leyenda: Presteza', 'Derribado'],
      secondaryTree: 'resolve',
      secondaryRuneIds: [8429, 8451],
      secondaryRunes: ['Condicionamiento', 'Sobrecrecimiento'],
      shardIds: ['attack_speed', 'adaptive', 'health_scaling'],
      shards: ['Velocidad de Ataque', 'Fuerza Adaptable', 'Vida Escalable'],
      playstyleNote:
        'Alarga los intercambios cuando tengas Conquistador cargado; Derribado amplifica tu daño contra campeones con más vida.',
    }
  }

  const antiTankVariant: RunePageVariant = {
    id: 'anti-tank',
    label: antiTankLabel,
    shortLabel: realRune1 ? 'Meta #2' : isSupport && !isTank ? 'Agresiva' : 'Anti-Tanque',
    whenToPick: antiTankWhen,
    page: hydrateRuneNames(antiTankPage, assets),
  }

  // Variant 3: Defensive / Anti-Poke / Anti-Burst
  let defensivePage: RunePage
  const defensiveLabel =
    isMarksman || isMage ? 'Defensiva / Anti-Burst' : 'Defensiva / Anti-Poke'
  const defensiveWhen =
    isMarksman || isMage
      ? 'Elígela contra asesinos, líneas de enganche agresivo o poke duro para sobrevivir a fase de líneas y escalar seguro.'
      : 'Ideal contra campeones a rango o líneas de mucho poke y CC donde necesites aguante extra en early game.'

  if (isMarksman) {
    defensivePage = {
      ...base,
      primaryTree: 'precision',
      keystoneId: 8021,
      keystone: 'Pies veloces',
      keystoneDesc:
        'Aporta curación constante y velocidad de movimiento para esquivar skillshots y aguantar el poke enemigo.',
      primaryRuneIds: [9101, 9103, 8299],
      primaryRunes: ['Absorber vida', 'Leyenda: Linaje', 'Último esfuerzo'],
      secondaryTree: 'resolve',
      secondaryRuneIds: [8473, 8451],
      secondaryRunes: ['Revestimiento de huesos', 'Sobrecrecimiento'],
      shardIds: ['attack_speed', 'adaptive', 'health_flat'],
      shards: ['Velocidad de Ataque', 'Fuerza Adaptable', 'Vida Fija'],
      summonerSpellIds: ['SummonerFlash', 'SummonerBarrier'],
      summonerSpells: ['Destello', 'Barrera'],
      playstyleNote:
        'Juega calmado hasta 2 objetos; Revestimiento de huesos + Barrera anulan los all-ins sorpresa.',
    }
  } else if (isSupport) {
    defensivePage = {
      ...base,
      primaryTree: 'resolve',
      keystoneId: 8465,
      keystone: 'Protector',
      keystoneDesc:
        'Crea un escudo instantáneo para ti y tu ADC cuando el rival intente hacer burst o dive.',
      primaryRuneIds: [8463, 8473, 8453],
      primaryRunes: ['Fuente de vida', 'Revestimiento de huesos', 'Revitalizar'],
      secondaryTree: 'inspiration',
      secondaryRuneIds: [8345, 8347],
      secondaryRunes: ['Entrega de galletas', 'Perspicacia cósmica'],
      shardIds: ['ability_haste', 'health_flat', 'tenacity'],
      shards: ['Aceleración de Habilidad', 'Vida Fija', 'Tenacidad y Res. Ralentización'],
      summonerSpellIds: ['SummonerFlash', 'SummonerExhaust'],
      summonerSpells: ['Destello', 'Extenuación'],
      playstyleNote:
        'Guarda Extenuación para el asesino enemigo y mantente en rango de Protector junto a tu carry.',
    }
  } else {
    // Keep primary tree if Resolve, else add strong Resolve secondary + flat HP & tenacity
    const useResolveSecondary = base.primaryTree !== 'resolve'
    defensivePage = {
      ...base,
      secondaryTree: useResolveSecondary ? 'resolve' : 'inspiration',
      secondaryRuneIds: useResolveSecondary ? [8444, 8473] : [8345, 8347],
      secondaryRunes: useResolveSecondary
        ? ['Fuerzas renovadas', 'Revestimiento de huesos']
        : ['Entrega de galletas', 'Perspicacia cósmica'],
      shardIds: [base.shardIds[0], 'health_flat', 'tenacity'],
      shards: [base.shards[0], 'Vida Fija', 'Tenacidad y Res. Ralentización'],
      summonerSpellIds: isJungle
        ? ['SummonerFlash', 'SummonerSmite']
        : ['SummonerFlash', 'SummonerTeleport'],
      summonerSpells: isJungle
        ? ['Destello', 'Aplastar']
        : ['Destello', 'Teleportar'],
      playstyleNote:
        'Fuerzas renovadas + Revestimiento de huesos y Tenacidad reducen el castigo en línea para llegar fuerte a teamfights.',
    }
  }

  const defensiveVariant: RunePageVariant = {
    id: 'defensive',
    label: defensiveLabel,
    shortLabel: 'Defensiva',
    whenToPick: defensiveWhen,
    page: hydrateRuneNames(defensivePage, assets),
  }

  return [standardVariant, antiTankVariant, defensiveVariant]
}
