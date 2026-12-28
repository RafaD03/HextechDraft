import {
  isItemCompatibleWithProfile,
  resolveEffectiveBuildProfile,
} from '../data/championArchetypes'
import { getItemIconUrl } from '../data/constants'
import type {
  BuildItemEntry,
  Champion,
  ChampionLiveMeta,
  DDragonAssets,
  EnemyDraft,
  LiveBuildAdvice,
  LiveGameContextSummary,
  LiveGamePhase,
  LiveGameSnapshot,
  LiveMomentumState,
  NextItemSuggestion,
  Role,
} from '../types/lol'
import { buildSituationalItems, conflictsWithExisting } from './itemBuilds'

const BOOT_IDS = new Set(['3006', '3020', '3047', '3111', '3158', '3009', '3117', '3005'])
const TRINKET_OR_CONSUMABLE_IDS = new Set([
  '3340', '3363', '3364', '2003', '2031', '2055', '2138', '2139', '2140',
  '1054', '1055', '1056', '1082', '1083', '1101', '1102', '1103',
])
const COMPONENT_ITEM_IDS = new Set([
  '1001', '1004', '1006', '1011', '1018', '1026', '1027', '1028', '1029', '1031',
  '1033', '1036', '1037', '1038', '1042', '1043', '1052', '1053', '1057', '1058',
  '2020', '2021', '2022', '3024', '3044', '3051', '3057', '3066', '3067', '3070',
  '3076', '3077', '3082', '3086', '3108', '3113', '3114', '3123', '3133', '3134',
  '3140', '3145', '3147', '3155', '3211', '3802', '3803', '3916', '4630', '4632',
  '6660', '6670',
])
const ANTI_HEAL_COMPLETED_IDS = new Set(['3033', '3165', '3075', '6609'])
const LETHALITY_ITEM_IDS = new Set(['3142', '6692', '6694', '3814', '6696', '6697', '6698', '6699', '3179'])
const HEALING_ITEM_IDS = new Set(['3074', '3153', '3072', '3065', '6617', '3107', '6610'])
const ARMOR_ITEM_IDS = new Set(['3068', '3075', '3110', '3143', '2502', '3157', '3026', '3190', '3109'])
const MR_ITEM_IDS = new Set(['3065', '2504', '3102', '3156', '3091', '4401'])
const CRIT_ITEM_IDS = new Set(['3031', '3036', '3033', '3085', '3046', '3094', '6676', '3032', '6675'])
const EXPENSIVE_LATE_DETOUR_IDS = new Set(['3026', '3089', '3135', '3036'])
const DEFENSIVE_SURVIVAL_IDS = new Set(['3157', '3102', '3026', '3053', '3143', '2504', '3156', '3110', '3190', '3091'])
const PERCENT_PEN_IDS = new Set(['3135', '3036', '3033', '6694', '3071'])

const FALLBACK_COSTS: Record<string, { name: string; gold: number }> = {
  '3157': { name: 'Reloj de arena de Zhonya', gold: 3250 },
  '3102': { name: 'Velo del hada de la muerte', gold: 3000 },
  '3135': { name: 'Bastón del Vacío', gold: 3000 },
  '3165': { name: 'Morellonomicón', gold: 2850 },
  '6653': { name: 'Tormento de Liandry', gold: 3000 },
  '3089': { name: 'Sombrero mortal de Rabadon', gold: 3500 },
  '3031': { name: 'Filo infinito', gold: 3500 },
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
  '3047': { name: 'Botas blindadas', gold: 1200 },
  '3111': { name: 'Botas de mercurio', gold: 1250 },
  '3020': { name: 'Botas de hechicero', gold: 1100 },
  '3006': { name: 'Grebas de berserker', gold: 1100 },
  '3158': { name: 'Botas jonias de la lucidez', gold: 900 },
  '6655': { name: 'Eco de Luden', gold: 2750 },
  '4645': { name: 'Llamasombría', gold: 3200 },
  '3116': { name: 'Cetro de cristal de Rylai', gold: 2600 },
  '3074': { name: 'Hidra voraz', gold: 3300 },
  '3078': { name: 'Fuerza de trinidad', gold: 3333 },
  '3181': { name: 'Rompecascos', gold: 3000 },
  '6672': { name: 'Verdugo de krakens', gold: 3000 },
}

function buildLiveEnemyDraft(
  liveEnemies: LiveGameSnapshot['enemies'],
  assets: DDragonAssets,
  fallbackDraft?: EnemyDraft
): EnemyDraft {
  const roleOrder: Role[] = ['top', 'jungle', 'mid', 'adc', 'support']
  const nextDraft: EnemyDraft = { top: null, jungle: null, mid: null, adc: null, support: null }
  const liveChamps = liveEnemies
    .map((e) => assets.championsById[e.championId.toLowerCase()])
    .filter((c): c is Champion => Boolean(c))

  if (liveChamps.length === 0) {
    return (
      fallbackDraft ?? { top: null, jungle: null, mid: null, adc: null, support: null }
    )
  }

  const unassigned: Champion[] = []
  for (const champ of liveChamps) {
    const openPreferredRole = champ.roles.find((r) => !nextDraft[r]) ?? null
    if (openPreferredRole) {
      nextDraft[openPreferredRole] = champ.id
    } else {
      unassigned.push(champ)
    }
  }
  for (const champ of unassigned) {
    const openRole = roleOrder.find((r) => !nextDraft[r])
    if (openRole) nextDraft[openRole] = champ.id
  }
  if (fallbackDraft) {
    const usedIds = new Set(Object.values(nextDraft).filter((v): v is string => Boolean(v)))
    for (const r of roleOrder) {
      const fbId = fallbackDraft[r]
      if (!nextDraft[r] && fbId && !usedIds.has(fbId)) {
        nextDraft[r] = fbId
        usedIds.add(fbId)
      }
    }
  }
  return nextDraft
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
  liveMeta?: ChampionLiveMeta | null,
  matchContext?: { enemyDraft?: EnemyDraft; laneOpponent?: Champion | null }
): LiveBuildAdvice {
  const ownedIds = new Set(liveGame.me.items.map((it) => it.id))
  const hasAnyBoots = liveGame.me.items.some((it) => BOOT_IDS.has(it.id))
  const hasAntiHeal = liveGame.me.items.some((it) => ANTI_HEAL_COMPLETED_IDS.has(it.id))
  const myLevel = liveGame.me.level
  const currentGold = liveGame.me.currentGold

  // Completed items currently in player's inventory (for visual display)
  const myCompletedItems: BuildItemEntry[] = liveGame.me.items
    .filter((it) => {
      if (TRINKET_OR_CONSUMABLE_IDS.has(it.id) || COMPONENT_ITEM_IDS.has(it.id)) return false
      if (BOOT_IDS.has(it.id)) return true
      const gold = it.price || assets.itemsById[it.id]?.gold || FALLBACK_COSTS[it.id]?.gold || 0
      return gold >= 2000
    })
    .map((it) => {
      const resolved = resolveItem(it.id, assets)
      return {
        ...resolved,
        name: it.name || resolved.name,
        gold: it.price || resolved.gold,
      }
    })

  // Authoritative + dynamic build profile (cross-checked with liveMeta core + player's own equipped items!)
  const profile = resolveEffectiveBuildProfile(myChampion, assets, liveMeta, ownedIds)
  const isMarksman = profile.isMarksman
  const isTank = profile.isTank
  const isSupport = myChampion.primaryRole === 'support'
  const isEnchanter = profile.isEnchanter
  const isMage = profile.isAp && !isEnchanter && !isTank
  const isAdAssassin = profile.archetype === 'ad-assassin'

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
    const champMeta = assets.championsById[enemy.championId.toLowerCase()]
    const displayName = champMeta?.name || enemy.championName || 'Rival'
    const dmgType = champMeta?.damageType ?? 'AD'

    let enemyArmor = 0
    let enemyMr = 0
    let enemyCrit = 0
    let enemyLethality = false
    let enemyHealingItems = false

    for (const item of enemy.items) {
      const itemGold =
        item.price || assets.itemsById[item.id]?.gold || FALLBACK_COSTS[item.id]?.gold || 0
      const isCompletedNonBoot =
        !BOOT_IDS.has(item.id) && !COMPONENT_ITEM_IDS.has(item.id) && itemGold >= 2000

      if (
        isCompletedNonBoot &&
        (ARMOR_ITEM_IDS.has(item.id) || hasItemTag(item.id, 'Armor', assets))
      ) {
        enemyArmor += 1
        armorItemCount += 1
      }
      if (
        isCompletedNonBoot &&
        (MR_ITEM_IDS.has(item.id) || hasItemTag(item.id, 'SpellBlock', assets))
      ) {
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
      (e.damageType === 'AD' || e.damageType === 'Híbrido' || e.hasLethality) &&
      (e.score >= 7.5 || e.level >= myLevel + 2)
  )
  const fedApThreat = enemyThreats.find(
    (e) =>
      (e.damageType === 'AP' || e.damageType === 'Híbrido') &&
      (e.score >= 7.5 || e.level >= myLevel + 2)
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
    if (ownedIds.has(id) || conflictsWithExisting(id, ownedIds)) return
    if (!BOOT_IDS.has(id) && !isItemCompatibleWithProfile(id, profile)) return
    if (BOOT_IDS.has(id) && hasAnyBoots) return
    if (ANTI_HEAL_COMPLETED_IDS.has(id) && hasAntiHeal) return
    if (pool.some((c) => c.id === id)) return
    pool.push({ id, priority, tag, reason })
  }

  // Compute Game Phase (early / mid / late)
  const completedNonBootCount = myCompletedItems.filter((it) => !BOOT_IDS.has(it.id)).length
  let phase: LiveGamePhase = 'mid'
  let phaseLabel = 'Mid Game'
  if (liveGame.gameTime < 840 || (completedNonBootCount === 0 && myLevel < 11)) {
    phase = 'early'
    phaseLabel = 'Early Game'
  } else if (
    liveGame.gameTime >= 1500 ||
    completedNonBootCount >= 3 ||
    myLevel >= 15
  ) {
    phase = 'late'
    phaseLabel = 'Late Game'
  }

  // Identify direct lane opponent & compute lane momentum (ahead / even / behind)
  const targetOpponentId = matchContext?.laneOpponent?.id?.toLowerCase() ?? null
  const laneRival =
    (targetOpponentId
      ? liveGame.enemies.find((e) => e.championId.toLowerCase() === targetOpponentId)
      : undefined) ??
    liveGame.enemies.find(
      (e) =>
        assets.championsById[e.championId.toLowerCase()]?.primaryRole ===
        myChampion.primaryRole
    ) ??
    liveGame.enemies.find((e) =>
      assets.championsById[e.championId.toLowerCase()]?.roles.includes(
        myChampion.primaryRole
      )
    )

  const laneRivalChamp = laneRival
    ? assets.championsById[laneRival.championId.toLowerCase()]
    : matchContext?.laneOpponent ?? null
  const laneOpponentName =
    laneRivalChamp?.name || laneRival?.championName || null

  const me = liveGame.me
  const myLaneScore =
    (me.kills - me.deaths) * 2 +
    (me.level - (laneRival?.level ?? me.level)) * 1.5 +
    ((me.creepScore || 0) - (laneRival?.creepScore || 0)) / 25

  let laneStatus: LiveMomentumState = 'even'
  if (myLaneScore >= 3 || (me.kills >= 3 && me.kills - me.deaths >= 2)) {
    laneStatus = 'ahead'
  } else if (myLaneScore <= -3 || (me.deaths >= 3 && me.deaths - me.kills >= 2)) {
    laneStatus = 'behind'
  }

  const laneLabel =
    laneStatus === 'ahead'
      ? `Ganando línea (${me.kills}/${me.deaths})`
      : laneStatus === 'behind'
        ? laneOpponentName
          ? `Por detrás vs ${laneOpponentName} (${me.kills}/${me.deaths})`
          : `Línea por detrás (${me.kills}/${me.deaths})`
        : `Línea igualada (${me.kills}/${me.deaths})`

  // Compute overall team momentum from real ally + enemy telemetry
  const allies = Array.isArray(liveGame.allies) ? liveGame.allies : []
  const allyKills = me.kills + allies.reduce((sum, p) => sum + p.kills, 0)
  const enemyKills = liveGame.enemies.reduce((sum, p) => sum + p.kills, 0)
  const killDiff = allyKills - enemyKills
  const allyAvgLvl =
    (me.level + allies.reduce((sum, p) => sum + p.level, 0)) / (1 + allies.length)
  const enemyAvgLvl =
    liveGame.enemies.length > 0
      ? liveGame.enemies.reduce((sum, p) => sum + p.level, 0) /
        liveGame.enemies.length
      : me.level
  const avgLvlDiff = allyAvgLvl - enemyAvgLvl

  let teamStatus: LiveMomentumState = 'even'
  if (killDiff >= 5 || avgLvlDiff >= 1.0) {
    teamStatus = 'ahead'
  } else if (killDiff <= -5 || avgLvlDiff <= -1.0) {
    teamStatus = 'behind'
  }

  const teamLabel =
    teamStatus === 'ahead'
      ? `Equipo por delante (${allyKills}-${enemyKills})`
      : teamStatus === 'behind'
        ? `Equipo por detrás (${allyKills}-${enemyKills})`
        : `Equipo igualado (${allyKills}-${enemyKills})`

  const context: LiveGameContextSummary = {
    phase,
    phaseLabel,
    laneStatus,
    laneLabel,
    teamStatus,
    teamLabel,
    laneOpponentName,
  }

  // 0. Prioritize the champion's REAL Meta Core Build adapted to the live enemy draft
  const liveEnemyDraft = buildLiveEnemyDraft(
    liveGame.enemies,
    assets,
    matchContext?.enemyDraft
  )
  const baselineBuild = buildSituationalItems(
    myChampion,
    liveEnemyDraft,
    assets,
    liveMeta
  )
  const ownedCoreCount = baselineBuild.core.filter((it) => ownedIds.has(it.id)).length
  const coreItemIds = new Set(baselineBuild.core.map((it) => it.id))

  // Phase-aware Core item priority
  baselineBuild.core.forEach((it, idx) => {
    let corePrio: number
    if (phase === 'early') {
      corePrio = idx === 0 && ownedCoreCount === 0 ? 99 : idx === 1 ? 90 : 80 - idx * 2
    } else if (phase === 'mid') {
      if (ownedCoreCount === 0 && idx === 0) {
        corePrio = 98
      } else if (idx === 1 && !ownedIds.has(it.id)) {
        corePrio = laneStatus === 'behind' ? 88 : 92
      } else {
        corePrio = 84 - idx * 2
      }
    } else {
      corePrio = 82 - idx * 2
    }

    const label = liveMeta?.coreItems?.length ? 'Core Meta Real' : 'Core Principal'
    const phaseNote =
      phase === 'early' && idx === 0
        ? `En Early Game prioriza cerrar tu Core #1 antes de desvíos situacionales.`
        : phase === 'mid' && laneStatus === 'ahead' && teamStatus !== 'behind'
          ? `Ganando línea en Mid Game → acelera tu Core #${idx + 1} para hacer snowball.`
          : `Objeto Core #${idx + 1} del meta actual para ${myChampion.name} — mantiene tu núcleo de daño/escala.`
    addCandidate(it.id, corePrio, label, phaseNote)
  })

  if (!hasAnyBoots && liveGame.gameTime >= 300) {
    let bootId = baselineBuild.boots.id
    let bootTag = 'Botas Meta'
    let bootReason = `${phaseLabel}: aún no tienes botas mejoradas → complétalas para ganar movilidad y rotaciones.`

    if (laneStatus === 'behind' && laneRivalChamp) {
      const rivalHasLethality = Boolean(
        laneRival?.items.some(
          (it) =>
            LETHALITY_ITEM_IDS.has(it.id) ||
            hasItemTag(it.id, 'ArmorPenetration', assets)
        )
      )
      const rivalIsApOrCc =
        laneRivalChamp.damageType === 'AP' || laneRivalChamp.tags.includes('cc-heavy')
      const rivalIsAd = laneRivalChamp.damageType === 'AD' || rivalHasLethality

      if (rivalIsAd) {
        bootId = '3047'
        bootTag = 'Botas Anti-AD'
        bootReason = `Por detrás vs ${laneRivalChamp.name} (${phaseLabel}) → Botas blindadas frenan su daño físico en línea.`
      } else if (rivalIsApOrCc) {
        bootId = '3111'
        bootTag = 'Botas Anti-AP/CC'
        bootReason = `Por detrás vs ${laneRivalChamp.name} (${phaseLabel}) → Botas de mercurio reducen su burst AP y CC.`
      }
    }

    const bootPrio = phase === 'early' ? 90 : 87
    addCandidate(bootId, bootPrio, bootTag, bootReason)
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

  // 3. Counter heavy enemy Armor stacking (for AD damage dealers ONLY)
  if (armorItemCount >= 2 && profile.isAd && !isTank && !isSupport) {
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

  // 4. Counter heavy enemy Magic Resist stacking (for AP damage dealers ONLY)
  if (mrItemCount >= 2 && isMage) {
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

  // 6. Counter Fed Crit Carries for Tanks / AD Bruisers (AP Bruisers use Zhonya instead!)
  if (
    (fedCritThreat || critItemCount >= 3) &&
    (isTank || profile.archetype === 'ad-bruiser')
  ) {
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
      it.reason || `Complemento sólido para escalar en ${phaseLabel} con ${myChampion.name}.`
    )
  })

  // 8. In Late Game, ensure capstone damage items are considered for mages / marksmen
  if (phase === 'late') {
    if (isMage && !ownedIds.has('3089')) {
      addCandidate(
        '3089',
        86,
        'Capstone AP',
        `Late Game: Sombrero mortal de Rabadon multiplica todo tu AP para cerrar teamfights.`
      )
    } else if (isMarksman && !ownedIds.has('3031')) {
      addCandidate(
        '3031',
        86,
        'Capstone Crítico',
        `Late Game: Filo infinito dispara el daño de tus críticos en peleas decisivas.`
      )
    }
  }

  // 9. Dynamically shape priorities & explanations by Phase + Lane + Team momentum
  for (const cand of pool) {
    if (BOOT_IDS.has(cand.id)) continue

    if (phase === 'early') {
      if (EXPENSIVE_LATE_DETOUR_IDS.has(cand.id) && !coreItemIds.has(cand.id)) {
        cand.priority -= 14
        cand.reason = `${cand.reason} (En Early Game conviene completar antes tu Core #1 y Botas.)`
      }
    } else if (phase === 'mid') {
      if (laneStatus === 'ahead' && teamStatus === 'behind') {
        if (DEFENSIVE_SURVIVAL_IDS.has(cand.id)) {
          cand.priority += 5
          cand.reason = `Vas por delante pero tu equipo va por detrás en Mid Game → protege tu recompensa. ${cand.reason}`
        }
      } else if (laneStatus === 'behind' || teamStatus === 'behind') {
        if (DEFENSIVE_SURVIVAL_IDS.has(cand.id)) {
          cand.priority += 6
          cand.reason = `Vas por detrás en Mid Game → prioriza supervivencia. ${cand.reason}`
        }
      } else if (laneStatus === 'ahead') {
        const isOffensiveCoreOrMeta =
          coreItemIds.has(cand.id) ||
          (!DEFENSIVE_SURVIVAL_IDS.has(cand.id) && !isTank && !isSupport)
        if (isOffensiveCoreOrMeta) {
          cand.priority += 5
          if (!cand.reason.includes('snowball')) {
            cand.reason = `Ganando línea en Mid Game → acelera daño para snowball. ${cand.reason}`
          }
        }
      }
    } else if (phase === 'late') {
      if (
        PERCENT_PEN_IDS.has(cand.id) &&
        (armorItemCount >= 2 || mrItemCount >= 2)
      ) {
        cand.priority += 6
        cand.reason = `Late Game: ${cand.reason}`
      }
      if (DEFENSIVE_SURVIVAL_IDS.has(cand.id) && (fedAdThreat || fedApThreat)) {
        cand.priority += 6
        cand.reason = `Late Game decisivo: ${cand.reason}`
      }
      if (
        (cand.id === '3089' && isMage) ||
        (cand.id === '3031' && isMarksman)
      ) {
        cand.priority += 7
      }
    }
  }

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

  const fallbackCandidates: CandidateRec[] = isMage
    ? [
        { id: '3157', priority: 50, tag: 'Situacional', reason: 'Estasis defensiva clave para sobrevivir a teamfights tardías.' },
        { id: '3089', priority: 48, tag: 'Alternativa', reason: 'Máximo pico de poder de habilidad si buscas cerrar rápido.' },
        { id: '3135', priority: 46, tag: 'Alternativa', reason: 'Penetración mágica porcentual contra resistencias rivales.' },
        { id: '3102', priority: 44, tag: 'Alternativa', reason: 'Escudo de hechizos para bloquear iniciaciones peligrosas.' },
      ]
    : isTank
      ? [
          { id: '3075', priority: 50, tag: 'Situacional', reason: 'Armadura sólida y Cortacuras contra tiradores enemigos.' },
          { id: '3143', priority: 48, tag: 'Alternativa', reason: 'Reduce el daño crítico y ralentiza a los carries rivales.' },
          { id: '2504', priority: 46, tag: 'Alternativa', reason: 'Escudo mágico masivo contra composiciones de burst AP.' },
          { id: '3065', priority: 44, tag: 'Alternativa', reason: 'Resistencia mágica y amplificación de curaciones/escudos.' },
        ]
      : isEnchanter
        ? [
            { id: '3190', priority: 50, tag: 'Situacional', reason: 'Escudo en área para proteger a todo tu equipo.' },
            { id: '3107', priority: 48, tag: 'Alternativa', reason: 'Curación en área decisiva en peleas por objetivos.' },
            { id: '3165', priority: 46, tag: 'Alternativa', reason: 'Aplica Cortacuras si tu equipo aún no lo compró.' },
            { id: '3157', priority: 44, tag: 'Alternativa', reason: 'Supervivencia adicional contra asesinos enemigos.' },
          ]
        : isMarksman
          ? [
              { id: '3036', priority: 50, tag: 'Situacional', reason: 'Penetración de armadura porcentual para sostener tu DPS.' },
              { id: '3026', priority: 48, tag: 'Alternativa', reason: 'Segunda vida crucial en peleas decisivas de late game.' },
              { id: '3046', priority: 46, tag: 'Alternativa', reason: 'Velocidad de ataque y movimiento para kitear mejor.' },
              { id: '3091', priority: 44, tag: 'Alternativa', reason: 'Resistencia mágica, velocidad de ataque y tenacidad.' },
            ]
          : [
              { id: '3026', priority: 50, tag: 'Situacional', reason: 'Objeto defensivo versátil para asegurar las últimas peleas.' },
              { id: '3053', priority: 48, tag: 'Alternativa', reason: 'Escudo y tenacidad para aguantar en medio de la pelea.' },
              { id: '3814', priority: 46, tag: 'Alternativa', reason: 'Escudo de hechizos para entrar sin ser frenado.' },
              { id: '3153', priority: 44, tag: 'Alternativa', reason: 'Daño porcentual y robo de vida para duelos largos.' },
            ]

  for (const fb of fallbackCandidates) {
    if (
      ownedIds.has(fb.id) ||
      conflictsWithExisting(fb.id, ownedIds) ||
      !isItemCompatibleWithProfile(fb.id, profile)
    ) {
      continue
    }
    if (pool.some((c) => c.id === fb.id)) continue
    pool.push(fb)
  }

  const primaryCand = pool[0]
  const primary = toSuggestion(
    primaryCand ?? {
      id: '3026',
      priority: 50,
      tag: 'Situacional',
      reason: 'Objeto defensivo versátil para asegurar las últimas peleas de equipo.',
    }
  )

  const usedWithPrimary = new Set<string>(ownedIds)
  usedWithPrimary.add(primary.item.id)

  const altCand = pool.find(
    (c) =>
      c.id !== primary.item.id &&
      !ownedIds.has(c.id) &&
      !conflictsWithExisting(c.id, usedWithPrimary)
  )
  const alternative = toSuggestion(
    altCand ?? {
      id: isMage ? '3089' : '3071',
      priority: 45,
      tag: 'Alternativa',
      reason: 'Opción ofensiva alternativa si vas por delante y buscas cerrar rápido.',
    }
  )

  return {
    primary,
    alternative,
    context,
    threats,
    myCompletedItems,
  }
}

export const LIVE_SIMULATION_SCENARIOS = [
  {
    name: 'Mid Game (18:45) · Equipo por detrás (8-16), Zed 7/1 + Aatrox',
    shortName: 'Mid · Zed 7/1',
  },
  {
    name: 'Late Game (28:10) · Equipo igualado (21-20), Tanques Full Armadura',
    shortName: 'Late · Full Armor',
  },
  {
    name: 'Early Game (10:20) · Ganando línea (3/0/1, 88 CS)',
    shortName: 'Early · Snowball',
  },
]

/**
 * Generates realistic simulated Live Client Data snapshots tailored to the user's current champion
 * so the user can test real-time item adaptation across Early / Mid / Late game without launching a match!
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

  // Mid-game starter inventory (Boots + 1st Core item)
  const midOwned = [baseline.boots, baseline.core[0]].map((it, slot) => ({
    id: it.id,
    name: it.name,
    price: it.gold,
    slot,
  }))

  // Late-game inventory (Boots + Core #1 + Core #2 + Core #3 if available)
  const lateOwned = [baseline.boots, ...baseline.core.slice(0, 3)].map((it, slot) => ({
    id: it.id,
    name: it.name,
    price: it.gold,
    slot,
  }))

  // Early-game inventory (Starter + basic components only, no completed item or upgraded boots)
  const earlyOwned = [
    { id: '1056', name: 'Anillo de Doran', price: 400, slot: 0 },
    { id: '1001', name: 'Botas', price: 300, slot: 1 },
    { id: '3802', name: 'Capítulo perdido', price: 1200, slot: 2 },
  ]

  if (safeIdx === 0) {
    // Mid Game (18:45) — Team behind 8-16, Zed 7/1 + Aatrox healing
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
        creepScore: 148,
        items: midOwned,
      },
      allies: [
        {
          championId: 'garen',
          championName: 'Garen',
          summonerName: 'DemaciaTop',
          level: 11,
          kills: 2,
          deaths: 5,
          assists: 1,
          creepScore: 132,
          items: [{ id: '3078', name: 'Fuerza de trinidad', price: 3333, slot: 0 }],
        },
        {
          championId: 'jarvaniv',
          championName: 'Jarvan IV',
          summonerName: 'FlagDrag',
          level: 10,
          kills: 1,
          deaths: 4,
          assists: 4,
          creepScore: 104,
          items: [{ id: '6692', name: 'Eclipse', price: 2900, slot: 0 }],
        },
        {
          championId: 'kaisa',
          championName: "Kai'Sa",
          summonerName: 'VoidADC',
          level: 10,
          kills: 2,
          deaths: 3,
          assists: 2,
          creepScore: 139,
          items: [{ id: '6672', name: 'Verdugo de krakens', price: 3000, slot: 0 }],
        },
        {
          championId: 'nautilus',
          championName: 'Nautilus',
          summonerName: 'HookCity',
          level: 9,
          kills: 0,
          deaths: 2,
          assists: 5,
          creepScore: 26,
          items: [{ id: '3190', name: 'Medallón de los Solari de Hierro', price: 2200, slot: 0 }],
        },
      ],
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
          kills: 1,
          deaths: 2,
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
          deaths: 0,
          assists: 9,
          creepScore: 28,
          items: [{ id: '3190', name: 'Medallón de los Solari de Hierro', price: 2200, slot: 0 }],
        },
      ],
    }
  }

  if (safeIdx === 1) {
    // Late Game (28:10) — Even team 21-20, Tanks stacking heavy Armor (Ornn, Malphite, Jinx)
    return {
      active: true,
      isSimulated: true,
      scenarioName: LIVE_SIMULATION_SCENARIOS[1].name,
      gameTime: 1690, // 28:10
      gameMode: 'CLASSIC',
      me: {
        championId: myChampion.id,
        championName: myChampion.name,
        level: 16,
        currentGold: 3250,
        kills: 6,
        deaths: 4,
        assists: 8,
        creepScore: 242,
        items: lateOwned,
      },
      allies: [
        {
          championId: 'darius',
          championName: 'Darius',
          summonerName: 'NoxianMight',
          level: 16,
          kills: 5,
          deaths: 4,
          assists: 6,
          creepScore: 224,
          items: [
            { id: '3047', name: 'Botas blindadas', price: 1200, slot: 0 },
            { id: '3078', name: 'Fuerza de trinidad', price: 3333, slot: 1 },
            { id: '3053', name: 'Calibrador de Sterak', price: 3200, slot: 2 },
          ],
        },
        {
          championId: 'viego',
          championName: 'Viego',
          summonerName: 'RuinedKing',
          level: 15,
          kills: 4,
          deaths: 5,
          assists: 7,
          creepScore: 186,
          items: [
            { id: '3111', name: 'Botas de mercurio', price: 1250, slot: 0 },
            { id: '3153', name: 'Hoja del rey arruinado', price: 3200, slot: 1 },
            { id: '3078', name: 'Fuerza de trinidad', price: 3333, slot: 2 },
          ],
        },
        {
          championId: 'jhin',
          championName: 'Jhin',
          summonerName: 'FourShots',
          level: 15,
          kills: 5,
          deaths: 4,
          assists: 9,
          creepScore: 238,
          items: [
            { id: '3009', name: 'Botas de rapidez', price: 1000, slot: 0 },
            { id: '3031', name: 'Filo infinito', price: 3500, slot: 1 },
            { id: '3094', name: 'Cañón de fuego rápido', price: 2650, slot: 2 },
          ],
        },
        {
          championId: 'lulu',
          championName: 'Lulu',
          summonerName: 'PixShield',
          level: 13,
          kills: 1,
          deaths: 3,
          assists: 16,
          creepScore: 34,
          items: [
            { id: '3158', name: 'Botas jonias de la lucidez', price: 900, slot: 0 },
            { id: '6617', name: 'Renovación de piedra lunar', price: 2200, slot: 1 },
            { id: '3107', name: 'Redención', price: 2300, slot: 2 },
          ],
        },
      ],
      enemies: [
        {
          championId: 'ornn',
          championName: 'Ornn',
          summonerName: 'ForgeMaster',
          level: 16,
          kills: 4,
          deaths: 3,
          assists: 11,
          creepScore: 226,
          items: [
            { id: '3047', name: 'Botas blindadas', price: 1200, slot: 0 },
            { id: '3068', name: 'Égida de fuego solar', price: 2800, slot: 1 },
            { id: '3075', name: 'Malla de espinas', price: 2450, slot: 2 },
            { id: '3143', name: 'Presagio de Randuin', price: 2700, slot: 3 },
          ],
        },
        {
          championId: 'malphite',
          championName: 'Malphite',
          summonerName: 'RockSolid',
          level: 15,
          kills: 3,
          deaths: 4,
          assists: 13,
          creepScore: 178,
          items: [
            { id: '3047', name: 'Botas blindadas', price: 1200, slot: 0 },
            { id: '3110', name: 'Corazón de hielo', price: 2500, slot: 1 },
            { id: '3068', name: 'Égida de fuego solar', price: 2800, slot: 2 },
            { id: '3075', name: 'Malla de espinas', price: 2450, slot: 3 },
          ],
        },
        {
          championId: 'galio',
          championName: 'Galio',
          summonerName: 'ColossusMid',
          level: 16,
          kills: 4,
          deaths: 4,
          assists: 10,
          creepScore: 215,
          items: [
            { id: '3111', name: 'Botas de mercurio', price: 1250, slot: 0 },
            { id: '2504', name: 'Rookern kaénico', price: 2900, slot: 1 },
            { id: '3157', name: 'Reloj de arena de Zhonya', price: 3250, slot: 2 },
          ],
        },
        {
          championId: 'jinx',
          championName: 'Jinx',
          summonerName: 'HyperJinx',
          level: 15,
          kills: 8,
          deaths: 5,
          assists: 6,
          creepScore: 254,
          items: [
            { id: '3006', name: 'Grebas de berserker', price: 1100, slot: 0 },
            { id: '3031', name: 'Filo infinito', price: 3500, slot: 1 },
            { id: '3085', name: 'Huracán de Runaan', price: 2650, slot: 2 },
            { id: '3036', name: 'Recuerdos de lord Dominik', price: 3300, slot: 3 },
          ],
        },
        {
          championId: 'leona',
          championName: 'Leona',
          summonerName: 'SolarFlare',
          level: 13,
          kills: 1,
          deaths: 5,
          assists: 15,
          creepScore: 38,
          items: [
            { id: '3190', name: 'Medallón de los Solari de Hierro', price: 2200, slot: 0 },
            { id: '3075', name: 'Malla de espinas', price: 2450, slot: 1 },
          ],
        },
      ],
    }
  }

  // Scenario 2: Early Game (10:20) — Ahead in lane (3/0/1, 88 CS vs rival 0/3), building 1st Core + Boots
  return {
    active: true,
    isSimulated: true,
    scenarioName: LIVE_SIMULATION_SCENARIOS[2].name,
    gameTime: 620, // 10:20
    gameMode: 'CLASSIC',
    me: {
      championId: myChampion.id,
      championName: myChampion.name,
      level: 8,
      currentGold: 1850,
      kills: 3,
      deaths: 0,
      assists: 1,
      creepScore: 88,
      items: earlyOwned,
    },
    allies: [
      {
        championId: 'sett',
        championName: 'Sett',
        summonerName: 'TheBossTop',
        level: 7,
        kills: 1,
        deaths: 1,
        assists: 1,
        creepScore: 72,
        items: [{ id: '1054', name: 'Escudo de Doran', price: 450, slot: 0 }],
      },
      {
        championId: 'xinzhao',
        championName: 'Xin Zhao',
        summonerName: 'Seneschal',
        level: 7,
        kills: 2,
        deaths: 0,
        assists: 3,
        creepScore: 58,
        items: [{ id: '3044', name: 'Bacteriófago', price: 1100, slot: 0 }],
      },
      {
        championId: 'ezreal',
        championName: 'Ezreal',
        summonerName: 'ArcaneShift',
        level: 6,
        kills: 1,
        deaths: 1,
        assists: 1,
        creepScore: 76,
        items: [{ id: '3070', name: 'Lágrima de la diosa', price: 400, slot: 0 }],
      },
      {
        championId: 'karma',
        championName: 'Karma',
        summonerName: 'MantraQ',
        level: 6,
        kills: 0,
        deaths: 1,
        assists: 2,
        creepScore: 14,
        items: [{ id: '3865', name: 'Atlas mundial', price: 400, slot: 0 }],
      },
    ],
    enemies: [
      {
        championId: 'mordekaiser',
        championName: 'Mordekaiser',
        summonerName: 'IronRevenant',
        level: 7,
        kills: 1,
        deaths: 1,
        assists: 0,
        creepScore: 68,
        items: [{ id: '1054', name: 'Escudo de Doran', price: 450, slot: 0 }],
      },
      {
        championId: 'lillia',
        championName: 'Lillia',
        summonerName: 'SleepyDeer',
        level: 6,
        kills: 1,
        deaths: 2,
        assists: 1,
        creepScore: 54,
        items: [{ id: '1001', name: 'Botas', price: 300, slot: 0 }],
      },
      {
        championId: 'ahri',
        championName: 'Ahri',
        summonerName: 'NineTails',
        level: 6,
        kills: 0,
        deaths: 3,
        assists: 0,
        creepScore: 58,
        items: [{ id: '1056', name: 'Anillo de Doran', price: 400, slot: 0 }],
      },
      {
        championId: 'jinx',
        championName: 'Jinx',
        summonerName: 'HyperJinx',
        level: 6,
        kills: 1,
        deaths: 1,
        assists: 0,
        creepScore: 71,
        items: [{ id: '1055', name: 'Espada de Doran', price: 450, slot: 0 }],
      },
      {
        championId: 'nami',
        championName: 'Nami',
        summonerName: 'Tidecaller',
        level: 5,
        kills: 0,
        deaths: 0,
        assists: 1,
        creepScore: 11,
        items: [{ id: '3865', name: 'Atlas mundial', price: 400, slot: 0 }],
      },
    ],
  }
}
