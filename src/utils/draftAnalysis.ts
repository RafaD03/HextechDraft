import { ROLE_LABELS } from '../data/constants'
import type {
  BanSuggestion,
  Champion,
  EnemyDraft,
  Role,
  TeamCompAlert,
  TeamCompAnalysis,
  TeamCompMetrics,
  TeamDraft,
} from '../types/lol'

/**
 * Recommends top 3 bans based on user's role & Champion Pool counters + meta ban pressure
 */
export function getBanSuggestions(
  userRole: Role,
  poolChampionIds: string[],
  enemyDraft: EnemyDraft,
  champions: Champion[],
  championsById: Record<string, Champion>
): BanSuggestion[] {
  const pickedEnemySet = new Set(
    Object.values(enemyDraft).filter((id): id is string => Boolean(id))
  )
  const poolSet = new Set(poolChampionIds)

  // Track which enemies counter the user's Champion Pool
  const threatenedPoolMap = new Map<string, { targets: string[]; totalDelta: number }>()

  for (const poolId of poolChampionIds) {
    const myChamp = championsById[poolId]
    if (!myChamp) continue
    for (const cnt of myChamp.counters) {
      if (poolSet.has(cnt.championId) || pickedEnemySet.has(cnt.championId)) continue
      const existing = threatenedPoolMap.get(cnt.championId) ?? {
        targets: [],
        totalDelta: 0,
      }
      if (!existing.targets.includes(myChamp.name)) {
        existing.targets.push(myChamp.name)
      }
      existing.totalDelta += cnt.delta
      threatenedPoolMap.set(cnt.championId, existing)
    }
  }

  const candidates = champions.filter(
    (c) =>
      !poolSet.has(c.id) &&
      !pickedEnemySet.has(c.id) &&
      (c.roles.includes(userRole) || threatenedPoolMap.has(c.id))
  )

  const ranked: BanSuggestion[] = candidates.map((champ) => {
    const threatInfo = threatenedPoolMap.get(champ.id)
    const protectsPool = Boolean(threatInfo && threatInfo.targets.length > 0)

    let priority =
      champ.banRate * 1.4 +
      (champ.winRate - 49) * 3.8 +
      (champ.tier === 'S+' ? 12 : champ.tier === 'S' ? 7 : 2)

    if (champ.primaryRole === userRole) priority += 5

    let reason = `Amenaza Tier ${champ.tier} en ${ROLE_LABELS[userRole]} (${champ.winRate.toFixed(1)}% WR · ${champ.banRate.toFixed(1)}% BR).`

    if (threatInfo && threatInfo.targets.length > 0) {
      priority += 28 + threatInfo.targets.length * 14 + threatInfo.totalDelta * 2
      const names = threatInfo.targets.slice(0, 2).join(' y ')
      reason = `Counter directo de tu pool (${names}) · ${champ.winRate.toFixed(1)}% WR.`
    } else if (champ.banRate >= 15) {
      reason = `Uno de los más baneados en ${ROLE_LABELS[userRole]} (${champ.banRate.toFixed(1)}% BR) — ${champ.threatLabel.toLowerCase()}.`
    }

    return {
      champion: champ,
      priority: Math.round(priority),
      reason,
      protectsPool,
    }
  })

  return ranked.sort((a, b) => b.priority - a.priority).slice(0, 3)
}

function computeTeamMetrics(champs: Champion[]): TeamCompMetrics {
  if (champs.length === 0) {
    return {
      count: 0,
      adPercent: 50,
      apPercent: 50,
      ccScore: 0,
      frontlineScore: 0,
      healingCount: 0,
      dashCount: 0,
    }
  }

  let adWeight = 0
  let apWeight = 0
  let ccRaw = 0
  let frontRaw = 0
  let healingCount = 0
  let dashCount = 0

  for (const c of champs) {
    if (c.damageType === 'AD') adWeight += 1
    else if (c.damageType === 'AP') apWeight += 1
    else if (c.damageType === 'Híbrido') {
      adWeight += 0.55
      apWeight += 0.45
    } else {
      // Tanque deals mixed/magic leaning slightly AP
      adWeight += 0.35
      apWeight += 0.65
    }

    if (c.tags.includes('cc-heavy')) ccRaw += 28
    else if (c.tags.includes('engage') || c.tags.includes('tank')) ccRaw += 18
    else if (c.tags.includes('mage') || c.tags.includes('enchanter')) ccRaw += 10
    else ccRaw += 5

    if (c.tags.includes('tank') || c.damageType === 'Tanque') frontRaw += 36
    else if (c.tags.includes('bruiser')) frontRaw += 22
    else if (c.tags.includes('engage')) frontRaw += 16
    else frontRaw += 3

    if (c.tags.includes('healing')) healingCount += 1
    if (c.tags.includes('dash')) dashCount += 1
  }

  const totalDmg = adWeight + apWeight || 1
  const adPercent = Math.round((adWeight / totalDmg) * 100)
  const apPercent = 100 - adPercent

  return {
    count: champs.length,
    adPercent,
    apPercent,
    ccScore: Math.min(100, Math.round(ccRaw)),
    frontlineScore: Math.min(100, Math.round(frontRaw)),
    healingCount,
    dashCount,
  }
}

/**
 * Compares Ally vs Enemy compositions and emits actionable warning badges
 */
export function analyzeTeamComps(
  allyDraft: TeamDraft,
  enemyDraft: TeamDraft,
  championsById: Record<string, Champion>
): TeamCompAnalysis {
  const allyChamps = Object.values(allyDraft)
    .filter((id): id is string => Boolean(id))
    .map((id) => championsById[id])
    .filter(Boolean)

  const enemyChamps = Object.values(enemyDraft)
    .filter((id): id is string => Boolean(id))
    .map((id) => championsById[id])
    .filter(Boolean)

  const allies = computeTeamMetrics(allyChamps)
  const enemies = computeTeamMetrics(enemyChamps)
  const alerts: TeamCompAlert[] = []

  const enemyAdCount = enemyChamps.filter((c) => c.damageType === 'AD').length
  const enemyApCount = enemyChamps.filter((c) => c.damageType === 'AP').length
  const allyApCount = allyChamps.filter(
    (c) => c.damageType === 'AP' || c.damageType === 'Híbrido'
  ).length
  const allyAdCount = allyChamps.filter(
    (c) => c.damageType === 'AD' || c.damageType === 'Híbrido'
  ).length

  if (enemyChamps.length >= 3 && (enemyAdCount >= 4 || enemies.adPercent >= 78)) {
    alerts.push({
      id: 'enemy-full-ad',
      severity: 'danger',
      label: 'Enemigo Full AD — prioriza Armadura / Botas blindadas',
    })
  } else if (enemyChamps.length >= 3 && (enemyApCount >= 4 || enemies.apPercent >= 78)) {
    alerts.push({
      id: 'enemy-full-ap',
      severity: 'danger',
      label: 'Enemigo Full AP — prioriza Resistencia Mágica / Mercurio',
    })
  }

  if (enemies.healingCount >= 2) {
    alerts.push({
      id: 'enemy-healing',
      severity: 'warning',
      label: `Mucha curación rival (${enemies.healingCount}) — compra Cortacuras pronto`,
    })
  }

  if (enemies.dashCount >= 3) {
    alerts.push({
      id: 'enemy-mobility',
      severity: 'info',
      label: `Alta movilidad rival (${enemies.dashCount} dashes) — guarda tu CC`,
    })
  }

  if (allyChamps.length >= 3 && allyApCount === 0) {
    alerts.push({
      id: 'ally-no-ap',
      severity: 'warning',
      label: 'Falta daño AP en tu equipo (el rival puede apilar armadura)',
    })
  } else if (allyChamps.length >= 3 && allyAdCount === 0) {
    alerts.push({
      id: 'ally-no-ad',
      severity: 'warning',
      label: 'Falta daño AD en tu equipo (el rival puede apilar Res. Mágica)',
    })
  }

  if (allyChamps.length >= 3 && allies.frontlineScore < 28) {
    alerts.push({
      id: 'ally-no-frontline',
      severity: 'warning',
      label: 'Tu equipo tiene poca Frontline — evita peleas frontales',
    })
  }

  if (enemies.ccScore >= 75 && allies.ccScore < 50) {
    alerts.push({
      id: 'enemy-heavy-cc',
      severity: 'info',
      label: 'Mucho CC enemigo — considera Tenacidad / Botas de mercurio',
    })
  }

  return { allies, enemies, alerts }
}
