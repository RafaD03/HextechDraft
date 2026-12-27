import { getItemIconUrl } from '../data/constants'
import type {
  BuildItemEntry,
  Champion,
  ChampionLiveMeta,
  DDragonAssets,
  LiveBuildAdvice,
  LiveGameSnapshot,
  NextItemSuggestion,
} from '../types/lol'
import { buildSituationalItems } from './itemBuilds'

const BOOT_IDS = new Set(['3006', '3020', '3047', '3111', '3158', '3009', '3117', '3005'])
const TRINKET_OR_CONSUMABLE_IDS = new Set([
  '3340', '3363', '3364', '2003', '2031', '2055', '2138', '2139', '2140',
  '1054', '1055', '1056', '1082', '1083', '1101', '1102', '1103',
])
const ANTI_HEAL_COMPLETED_IDS = new Set(['3033', '3165', '3075', '6609'])
const LETHALITY_ITEM_IDS = new Set(['3142', '6692', '6694', '3814', '6696', '6697', '6698', '6699', '3179'])
const HEALING_ITEM_IDS = new Set(['3074', '3153', '3072', '3065', '6617', '3107', '6610'])
const ARMOR_ITEM_IDS = new Set(['3047', '3068', '3075', '3110', '3143', '2502', '3157', '3026', '3190', '3109'])
const MR_ITEM_IDS = new Set(['3111', '3065', '2504', '3102', '3156', '3091', '4401'])
const CRIT_ITEM_IDS = new Set(['3031', '3036', '3033', '3085', '3046', '3094', '6676', '3032', '6675'])

const FALLBACK_COSTS: Record<string, { name: string; gold: number }> = {
  '3157': { name: 'Reloj de arena de Zhonya', gold: 3250 },
  '3102': { name: 'Velo del hada de la muerte', gold: 3000 },
  '3135': { name: 'Bastón del Vacío', gold: 3000 },
  '3165': { name: 'Morellonomicón', gold: 2850 },
  '6653': { name: 'Tormento de Liandry', gold: 3000 },
  '3089': { name: 'Sombrero mortal de Rabadon', gold: 3500 },
  '3036': { name: 'Recuerdos de lord Dominik', gold: 3300 },
  '3033': { name: 'Recordatorio letal', gold: 3000 },
  '3026': { name: 'Ángel de la guarda', gold: 3200 },
  '3091': { name: 'Final del ingenio', gold: 2800 },
  '3156': { name: 'Fauces de Malmortius', gold: 3100 },
  '3075': { name: 'Malla de espinas', gold: 2450 },
  '3143': { name: 'Presagio de Randuin', gold: 2700 },
  '3110': { name: 'Corazón de hielo', gold: 2500 },
  '2504': { name: 'Rookern kaénico', gold: 2900 },
  '3071': { name: 'Cuchilla negra', gold: 3000 },
  '6694': { name: 'Rencor de Serylda', gold: 3000 },
  '6609': { name: 'Mecanoespada punki', gold: 3000 },
  '3153': { name: 'Hoja del rey arruinado', gold: 3200 },
  '3053': { name: 'Calibrador de Sterak', gold: 3200 },
  '3190': { name: 'Medallón de los Solari de Hierro', gold: 2200 },
  '3814': { name: 'Filo de la noche', gold: 3000 },
}

function resolveItem(id: string, assets: DDragonAssets): BuildItemEntry {
  const live = assets.itemsById[id]
  const fb = FALLBACK_COSTS[id]
  return {
    id,
    name: live?.name ?? fb?.name ?? `Objeto #${id}`,
    gold: live?.gold ?? fb?.gold ?? 3000,
    iconUrl: live?.iconUrl ?? getItemIconUrl(id, assets.version),
  }
}

function hasItemTag(id: string, tag: string, assets: DDragonAssets): boolean {
  return assets.itemsById[id]?.tags?.includes(tag) ?? false
}

export function computeLiveNextItemAdvice(
  myChampion: Champion,
  liveGame: LiveGameSnapshot,
  assets: DDragonAssets,
  liveMeta?: ChampionLiveMeta | null
): LiveBuildAdvice {
  const ownedIds = new Set(liveGame.me.items.map((it) => it.id))
  const hasAnyBoots = liveGame.me.items.some((it) => BOOT_IDS.has(it.id))
  const hasAntiHeal = liveGame.me.items.some((it) => ANTI_HEAL_COMPLETED_IDS.has(it.id))
  const myLevel = liveGame.me.level
  const currentGold = liveGame.me.currentGold

  // Completed items currently in player's inventory (for visual display)
  const myCompletedItems: BuildItemEntry[] = liveGame.me.items
    .filter((it) => !TRINKET_OR_CONSUMABLE_IDS.has(it.id))
    .map((it) => {
      const resolved = resolveItem(it.id, assets)
      return {
        ...resolved,
        name: it.name || resolved.name,
        gold: it.price || resolved.gold,
      }
    })

  // Archetype flags for my champion (Fighter prioritized over Tank!)
  const isMarksman = myChampion.riotTags.includes('Marksman')
  const isFighter = myChampion.riotTags.includes('Fighter')
  const isTank =
    !isFighter &&
    (myChampion.damageType === 'Tanque' || myChampion.riotTags[0] === 'Tank')
  const isSupport = myChampion.primaryRole === 'support'
  const isEnchanter = myChampion.tags.includes('enchanter')
  const isMage =
    !isTank &&
    !isFighter &&
    (myChampion.riotTags.includes('Mage') || myChampion.damageType === 'AP')
  const isAdAssassin =
    myChampion.tags.includes('assassin') && myChampion.damageType === 'AD'

  // Analyze real enemy threats (KDA + level advantage + actual purchased items!)
  let armorItemCount = 0
  let mrItemCount = 0
  let critItemCount = 0
  const armorStackerNames: string[] = []
  const mrStackerNames: string[] = []
  const healingThreatNames: string[] = []

  type ThreatCandidate = {
    name: string
    kda: string
    level: number
    damageType: Champion['damageType']
    score: number
    hasLethality: boolean
    hasCrit: boolean
    hasHealing: boolean
  }

  const enemyThreats: ThreatCandidate[] = []

  for (const enemy of liveGame.enemies) {
    const champMeta = assets.championsById[enemy.championId]
    const displayName = champMeta?.name || enemy.championName || 'Rival'
    const dmgType = champMeta?.damageType ?? 'AD'

    let enemyArmor = 0
    let enemyMr = 0
    let enemyCrit = 0
    let enemyLethality = false
    let enemyHealingItems = false

    for (const item of enemy.items) {
      if (ARMOR_ITEM_IDS.has(item.id) || hasItemTag(item.id, 'Armor', assets)) {
        enemyArmor += 1
        armorItemCount += 1
      }
      if (MR_ITEM_IDS.has(item.id) || hasItemTag(item.id, 'SpellBlock', assets)) {
        enemyMr += 1
        mrItemCount += 1
      }
      if (CRIT_ITEM_IDS.has(item.id) || hasItemTag(item.id, 'CriticalStrike', assets)) {
        enemyCrit += 1
        critItemCount += 1
      }
      if (LETHALITY_ITEM_IDS.has(item.id) || hasItemTag(item.id, 'ArmorPenetration', assets)) {
        enemyLethality = true
      }
      if (HEALING_ITEM_IDS.has(item.id) || hasItemTag(item.id, 'LifeSteal', assets)) {
        enemyHealingItems = true
      }
    }

    if (enemyArmor >= 1) armorStackerNames.push(displayName)
    if (enemyMr >= 1) mrStackerNames.push(displayName)

    const isHealingChamp = Boolean(champMeta?.tags.includes('healing'))
    if (enemyHealingItems || (isHealingChamp && enemy.kills >= 3)) {
      healingThreatNames.push(displayName)
    }

    const threatScore =
      enemy.kills * 2.3 +
      enemy.assists * 0.55 -
      enemy.deaths * 1.3 +
      (enemy.level - myLevel) * 2.0 +
      (enemyLethality ? 2 : 0) +
      (enemyCrit >= 2 ? 2 : 0)

    enemyThreats.push({
      name: displayName,
      kda: `${enemy.kills}/${enemy.deaths}`,
      level: enemy.level,
      damageType: dmgType,
      score: threatScore,
      hasLethality: enemyLethality,
      hasCrit: enemyCrit >= 2,
      hasHealing: enemyHealingItems || isHealingChamp,
    })
  }

  enemyThreats.sort((a, b) => b.score - a.score)

  const fedAdThreat = enemyThreats.find(
    (e) =>
      (e.damageType === 'AD' || e.hasLethality) &&
      (e.score >= 7.5 || e.level >= myLevel + 2)
  )
  const fedApThreat = enemyThreats.find(
    (e) => e.damageType === 'AP' && (e.score >= 7.5 || e.level >= myLevel + 2)
  )
  const fedCritThreat = enemyThreats.find((e) => e.hasCrit && e.score >= 5)

  // Live threat badges for the UI
  const threats: LiveBuildAdvice['threats'] = []
  if (fedAdThreat) {
    threats.push({
      id: 'fed-ad',
      severity: 'danger',
      label: `${fedAdThreat.name} ${fedAdThreat.kda} (Nvl ${fedAdThreat.level})${fedAdThreat.hasLethality ? ' · Letalidad' : ' · AD'}`,
    })
  }
  if (fedApThreat) {
    threats.push({
      id: 'fed-ap',
      severity: 'danger',
      label: `${fedApThreat.name} ${fedApThreat.kda} (Nvl ${fedApThreat.level}) · Burst AP`,
    })
  }
  if (fedCritThreat && fedCritThreat.name !== fedAdThreat?.name) {
    threats.push({
      id: 'fed-crit',
      severity: 'warning',
      label: `${fedCritThreat.name} ${fedCritThreat.kda} · Alto Crítico`,
    })
  }
  if (armorItemCount >= 2) {
    threats.push({
      id: 'armor-stack',
      severity: 'warning',
      label: `Armadura rival (${armorStackerNames.slice(0, 2).join(', ')})`,
    })
  }
  if (mrItemCount >= 2) {
    threats.push({
      id: 'mr-stack',
      severity: 'warning',
      label: `Res. Mágica rival (${mrStackerNames.slice(0, 2).join(', ')})`,
    })
  }
  if (healingThreatNames.length >= 1) {
    threats.push({
      id: 'healing-threat',
      severity: 'info',
      label: `Curación/Robo de vida (${healingThreatNames.slice(0, 2).join(', ')})`,
    })
  }

  // Scored recommendation pool
  type CandidateRec = {
    id: string
    priority: number
    tag: string
    reason: string
  }
  const pool: CandidateRec[] = []

  const addCandidate = (id: string, priority: number, tag: string, reason: string) => {
    if (ownedIds.has(id)) return
    if (BOOT_IDS.has(id) && hasAnyBoots) return
    if (ANTI_HEAL_COMPLETED_IDS.has(id) && hasAntiHeal) return
    if (pool.some((c) => c.id === id)) return
    pool.push({ id, priority, tag, reason })
  }

  // 0. Prioritize the champion's REAL Meta Core Build first (1st and 2nd Core items before situational detours!)
  const emptyDraft = { top: null, jungle: null, mid: null, adc: null, support: null }
  const baselineBuild = buildSituationalItems(myChampion, emptyDraft, assets, liveMeta)
  const ownedCoreCount = baselineBuild.core.filter((it) => ownedIds.has(it.id)).length

  // If the player hasn't finished their 1st Core item yet, keep Core #1 top priority (priority 98)
  baselineBuild.core.forEach((it, idx) => {
    const corePrio =
      ownedCoreCount === 0 && idx === 0
        ? 98
        : ownedCoreCount <= 1 && idx <= 1
          ? 91 - idx * 2
          : 82 - idx * 2
    const label = liveMeta?.coreItems?.length ? 'Core Meta Real' : 'Core Principal'
    addCandidate(
      it.id,
      corePrio,
      label,
      `Objeto Core #${idx + 1} del meta actual para ${myChampion.name} — prioriza completar tu núcleo de daño/escala.`
    )
  })

  if (!hasAnyBoots && liveGame.gameTime >= 300) {
    addCandidate(
      baselineBuild.boots.id,
      86,
      'Botas Meta',
      `Aún no tienes botas mejoradas → complétalas para ganar movilidad y rotaciones.`
    )
  }

  // 1. Counter fed AD Assassin / Burst
  if (fedAdThreat) {
    const desc = `${fedAdThreat.name} enemigo va ${fedAdThreat.kda} (Nvl ${fedAdThreat.level})${fedAdThreat.hasLethality ? ' con letalidad' : ''}`
    if (isMage) {
      addCandidate(
        '3157',
        96,
        'Anti-Burst AD',
        `${desc} → prioriza Reloj de arena de Zhonya para anular su combo con Estasis.`
      )
    } else if (isTank) {
      addCandidate(
        fedCritThreat || critItemCount >= 2 ? '3143' : '3110',
        94,
        'Anti-AD',
        `${desc} → acumula armadura y reduce su DPS físico en teamfights.`
      )
    } else if (isEnchanter) {
      addCandidate(
        '3190',
        92,
        'Escudo Anti-Burst',
        `${desc} → Medallón de los Solari protege a tu equipo frente a su burst explosivo.`
      )
    } else {
      addCandidate(
        '3026',
        92,
        'Supervivencia AD',
        `${desc} → Ángel de la guarda aporta armadura y segunda vida contra su burst.`
      )
    }
  }

  // 2. Counter fed AP Mage / Burst
  if (fedApThreat) {
    const desc = `${fedApThreat.name} enemigo va ${fedApThreat.kda} (Nvl ${fedApThreat.level}) con alto daño AP`
    if (isMage) {
      addCandidate(
        '3102',
        95,
        'Anti-Burst AP',
        `${desc} → prioriza Velo del hada de la muerte para bloquear su habilidad inicial.`
      )
    } else if (isTank) {
      addCandidate(
        '2504',
        95,
        'Muro Anti-AP',
        `${desc} → Rookern kaénico absorbe gran parte de su burst mágico.`
      )
    } else if (isMarksman) {
      addCandidate(
        '3091',
        91,
        'Anti-AP + Tenacidad',
        `${desc} → Final del ingenio te da resistencia mágica y velocidad de ataque.`
      )
    } else {
      addCandidate(
        '3156',
        93,
        'Escudo Anti-AP',
        `${desc} → Fauces de Malmortius evita que te borre de un combo mágico.`
      )
    }
  }

  // 3. Counter heavy enemy Armor stacking (for AD damage dealers)
  if (armorItemCount >= 2 && myChampion.damageType !== 'AP' && !isTank && !isSupport) {
    const stackers = armorStackerNames.slice(0, 2).join(' y ')
    if (isMarksman) {
      addCandidate(
        healingThreatNames.length > 0 && !hasAntiHeal ? '3033' : '3036',
        90,
        'Penetración Armadura',
        `Los rivales apilan armadura (${stackers}) → prioriza penetración porcentual para mantener tu DPS.`
      )
    } else if (isAdAssassin) {
      addCandidate(
        '6694',
        90,
        'Penetración Armadura',
        `Los rivales apilan armadura (${stackers}) → Rencor de Serylda atraviesa sus resistencias.`
      )
    } else {
      addCandidate(
        '3071',
        89,
        'Reduce Armadura',
        `Los rivales apilan armadura (${stackers}) → Cuchilla negra reduce su armadura para todo tu equipo.`
      )
    }
  }

  // 4. Counter heavy enemy Magic Resist stacking (for AP damage dealers)
  if (mrItemCount >= 2 && (isMage || myChampion.damageType === 'AP')) {
    const stackers = mrStackerNames.slice(0, 2).join(' y ')
    addCandidate(
      '3135',
      91,
      'Penetración Mágica',
      `El equipo enemigo apila Resistencia Mágica (${stackers}) → Bastón del Vacío es clave para seguir haciendo daño.`
    )
  }

  // 5. Counter Enemy Healing / Lifesteal
  if (healingThreatNames.length >= 1 && !hasAntiHeal) {
    const healers = healingThreatNames.slice(0, 2).join(' y ')
    const healPrio = healingThreatNames.length >= 2 ? 89 : 84
    if (isMarksman) {
      addCandidate(
        '3033',
        healPrio,
        'Heridas Graves',
        `${healers} están acumulando mucha curación/robo de vida → Recordatorio letal corta su sustain.`
      )
    } else if (isMage || isEnchanter) {
      addCandidate(
        '3165',
        healPrio,
        'Heridas Graves',
        `${healers} tienen alto sustain en peleas → Morellonomicón aplica Heridas Graves en área.`
      )
    } else if (isTank) {
      addCandidate(
        '3075',
        healPrio,
        'Heridas Graves',
        `${healers} dependen de curación y básicos → Malla de espinas corta su regeneración al golpearte.`
      )
    } else {
      addCandidate(
        '6609',
        healPrio,
        'Heridas Graves',
        `${healers} se curan demasiado en duelos → Mecanoespada punki neutraliza su sustain.`
      )
    }
  }

  // 6. Counter Fed Crit Carries for Tanks/Bruisers
  if ((fedCritThreat || critItemCount >= 3) && (isTank || myChampion.tags.includes('bruiser'))) {
    const critName = fedCritThreat?.name ?? 'los carries críticos'
    addCandidate(
      '3143',
      88,
      'Anti-Crítico',
      `Alto daño crítico rival (${critName}) → Presagio de Randuin reduce un 30% el daño de sus críticos.`
    )
  }

  // 7. Fill remaining options from situational meta pool
  baselineBuild.situational.forEach((it, idx) => {
    addCandidate(
      it.id,
      68 - idx * 2,
      it.tag || 'Situacional',
      it.reason || `Complemento sólido para escalar en el juego tardío con ${myChampion.name}.`
    )
  })

  pool.sort((a, b) => b.priority - a.priority)

  const toSuggestion = (cand: CandidateRec): NextItemSuggestion => {
    const item = resolveItem(cand.id, assets)
    const goldNeeded = Math.max(0, item.gold - currentGold)
    return {
      item,
      canAfford: currentGold >= item.gold && item.gold > 0,
      goldNeeded,
      tag: cand.tag,
      reason: cand.reason,
    }
  }

  const primary = toSuggestion(
    pool[0] ?? {
      id: '3026',
      priority: 50,
      tag: 'Situacional',
      reason: 'Objeto defensivo versátil para asegurar las últimas peleas de equipo.',
    }
  )

  const alternative = toSuggestion(
    pool[1] ?? {
      id: isMage ? '3089' : '3053',
      priority: 45,
      tag: 'Alternativa',
      reason: 'Opción ofensiva alternativa si vas por delante y buscas cerrar rápido.',
    }
  )

  return {
    primary,
    alternative,
    threats,
    myCompletedItems,
  }
}

export const LIVE_SIMULATION_SCENARIOS = [
  {
    name: 'Zed 7/1 con Letalidad + Aatrox con Curación',
    shortName: 'Zed 7/1 Letalidad',
  },
  {
    name: 'Enemigos apilando Armadura y Vida (Ornn + Malphite)',
    shortName: 'Rival Full Armadura',
  },
  {
    name: 'Syndra 8/1 Burst AP + Jinx Crítico',
    shortName: 'Syndra 8/1 AP',
  },
]

/**
 * Generates realistic simulated Live Client Data snapshots tailored to the user's current champion
 * so the user can test real-time item adaptation without launching a live match!
 */
export function buildSimulatedLiveGame(
  myChampion: Champion,
  scenarioIndex: number,
  assets: DDragonAssets
): LiveGameSnapshot {
  const safeIdx =
    ((scenarioIndex % LIVE_SIMULATION_SCENARIOS.length) +
      LIVE_SIMULATION_SCENARIOS.length) %
    LIVE_SIMULATION_SCENARIOS.length

  const baseline = buildSituationalItems(
    myChampion,
    { top: null, jungle: null, mid: null, adc: null, support: null },
    assets
  )

  // Give player realistic mid-game inventory (Boots + 1st Core item) so advisor never repeats them
  const starterOwned = [baseline.boots, baseline.core[0]].map((it, slot) => ({
    id: it.id,
    name: it.name,
    price: it.gold,
    slot,
  }))

  if (safeIdx === 0) {
    return {
      active: true,
      isSimulated: true,
      scenarioName: LIVE_SIMULATION_SCENARIOS[0].name,
      gameTime: 1125, // 18:45
      gameMode: 'CLASSIC',
      me: {
        championId: myChampion.id,
        championName: myChampion.name,
        level: 11,
        currentGold: 3350,
        kills: 3,
        deaths: 2,
        assists: 4,
        items: starterOwned,
      },
      enemies: [
        {
          championId: 'aatrox',
          championName: 'Aatrox',
          summonerName: 'DarkinBlade',
          level: 12,
          kills: 5,
          deaths: 2,
          assists: 3,
          creepScore: 158,
          items: [
            { id: '3047', name: 'Botas blindadas', price: 1200, slot: 0 },
            { id: '6692', name: 'Eclipse', price: 2900, slot: 1 },
            { id: '3074', name: 'Hidra voraz', price: 3300, slot: 2 },
          ],
        },
        {
          championId: 'leesin',
          championName: 'Lee Sin',
          summonerName: 'KickFlash',
          level: 11,
          kills: 3,
          deaths: 3,
          assists: 6,
          creepScore: 122,
          items: [
            { id: '3047', name: 'Botas blindadas', price: 1200, slot: 0 },
            { id: '6692', name: 'Eclipse', price: 2900, slot: 1 },
          ],
        },
        {
          championId: 'zed',
          championName: 'Zed',
          summonerName: 'ShadowOTP',
          level: 13,
          kills: 7,
          deaths: 1,
          assists: 2,
          creepScore: 171,
          items: [
            { id: '3158', name: 'Botas jonias de la lucidez', price: 900, slot: 0 },
            { id: '3142', name: 'Filo fantasmal de Youmuu', price: 2800, slot: 1 },
            { id: '6692', name: 'Eclipse', price: 2900, slot: 2 },
          ],
        },
        {
          championId: 'jinx',
          championName: 'Jinx',
          summonerName: 'Fishbones',
          level: 10,
          kills: 2,
          deaths: 4,
          assists: 3,
          creepScore: 141,
          items: [{ id: '6672', name: 'Verdugo de krakens', price: 3000, slot: 0 }],
        },
        {
          championId: 'thresh',
          championName: 'Thresh',
          summonerName: 'LanternPls',
          level: 9,
          kills: 0,
          deaths: 3,
          assists: 9,
          creepScore: 28,
          items: [{ id: '3190', name: 'Medallón de los Solari de Hierro', price: 2200, slot: 0 }],
        },
      ],
    }
  }

  if (safeIdx === 1) {
    return {
      active: true,
      isSimulated: true,
      scenarioName: LIVE_SIMULATION_SCENARIOS[1].name,
      gameTime: 1380, // 23:00
      gameMode: 'CLASSIC',
      me: {
        championId: myChampion.id,
        championName: myChampion.name,
        level: 13,
        currentGold: 2780,
        kills: 4,
        deaths: 2,
        assists: 5,
        items: starterOwned,
      },
      enemies: [
        {
          championId: 'ornn',
          championName: 'Ornn',
          summonerName: 'ForgeMaster',
          level: 14,
          kills: 3,
          deaths: 1,
          assists: 7,
          creepScore: 185,
          items: [
            { id: '3047', name: 'Botas blindadas', price: 1200, slot: 0 },
            { id: '3068', name: 'Égida de fuego solar', price: 2800, slot: 1 },
            { id: '3075', name: 'Malla de espinas', price: 2450, slot: 2 },
            { id: '2504', name: 'Rookern kaénico', price: 2900, slot: 3 },
          ],
        },
        {
          championId: 'amumu',
          championName: 'Amumu',
          summonerName: 'SadMummy',
          level: 12,
          kills: 2,
          deaths: 2,
          assists: 10,
          creepScore: 132,
          items: [
            { id: '3047', name: 'Botas blindadas', price: 1200, slot: 0 },
            { id: '3068', name: 'Égida de fuego solar', price: 2800, slot: 1 },
            { id: '3110', name: 'Corazón de hielo', price: 2500, slot: 2 },
          ],
        },
        {
          championId: 'galio',
          championName: 'Galio',
          summonerName: 'ColossusMid',
          level: 13,
          kills: 2,
          deaths: 2,
          assists: 8,
          creepScore: 164,
          items: [
            { id: '3111', name: 'Botas de mercurio', price: 1250, slot: 0 },
            { id: '2504', name: 'Rookern kaénico', price: 2900, slot: 1 },
          ],
        },
        {
          championId: 'caitlyn',
          championName: 'Caitlyn',
          summonerName: 'HeadshotADC',
          level: 12,
          kills: 4,
          deaths: 3,
          assists: 4,
          creepScore: 178,
          items: [
            { id: '3031', name: 'Filo infinito', price: 3500, slot: 0 },
            { id: '3094', name: 'Cañón de fuego rápido', price: 2650, slot: 1 },
          ],
        },
        {
          championId: 'leona',
          championName: 'Leona',
          summonerName: 'SolarFlare',
          level: 10,
          kills: 1,
          deaths: 4,
          assists: 11,
          creepScore: 34,
          items: [{ id: '3075', name: 'Malla de espinas', price: 2450, slot: 0 }],
        },
      ],
    }
  }

  return {
    active: true,
    isSimulated: true,
    scenarioName: LIVE_SIMULATION_SCENARIOS[2].name,
    gameTime: 1260, // 21:00
    gameMode: 'CLASSIC',
    me: {
      championId: myChampion.id,
      championName: myChampion.name,
      level: 12,
      currentGold: 3180,
      kills: 3,
      deaths: 3,
      assists: 6,
      items: starterOwned,
    },
    enemies: [
      {
        championId: 'mordekaiser',
        championName: 'Mordekaiser',
        summonerName: 'IronRevenant',
        level: 12,
        kills: 3,
        deaths: 2,
        assists: 3,
        creepScore: 162,
        items: [{ id: '3116', name: 'Cetro de cristal de Rylai', price: 2600, slot: 0 }],
      },
      {
        championId: 'lillia',
        championName: 'Lillia',
        summonerName: 'SleepyDeer',
        level: 12,
        kills: 4,
        deaths: 2,
        assists: 7,
        creepScore: 158,
        items: [{ id: '6653', name: 'Tormento de Liandry', price: 3000, slot: 0 }],
      },
      {
        championId: 'syndra',
        championName: 'Syndra',
        summonerName: 'DarkSovereign',
        level: 14,
        kills: 8,
        deaths: 1,
        assists: 4,
        creepScore: 192,
        items: [
          { id: '3020', name: 'Botas de hechicero', price: 1100, slot: 0 },
          { id: '6655', name: 'Eco de Luden', price: 2750, slot: 1 },
          { id: '4645', name: 'Llamasombría', price: 3200, slot: 2 },
        ],
      },
      {
        championId: 'jinx',
        championName: 'Jinx',
        summonerName: 'HyperJinx',
        level: 12,
        kills: 6,
        deaths: 2,
        assists: 4,
        creepScore: 184,
        items: [
          { id: '3031', name: 'Filo infinito', price: 3500, slot: 0 },
          { id: '3085', name: 'Huracán de Runaan', price: 2650, slot: 1 },
        ],
      },
      {
        championId: 'nami',
        championName: 'Nami',
        summonerName: 'Tidecaller',
        level: 10,
        kills: 1,
        deaths: 2,
        assists: 12,
        creepScore: 22,
        items: [{ id: '6617', name: 'Renovación de piedra lunar', price: 2200, slot: 0 }],
      },
    ],
  }
}
