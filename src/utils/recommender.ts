import type { Champion, EnemyDraft, Recommendation, Role } from '../types/lol'

const TIER_BASE_BONUS: Record<Champion['tier'], number> = {
  'S+': 10,
  S: 7,
  A: 4,
  B: 1,
}

export function getRecommendations(
  userRole: Role,
  enemyDraft: EnemyDraft,
  champions: Champion[],
  championsById: Record<string, Champion>,
  patchVersion = 'actual',
  poolChampionIds: string[] = [],
  prioritizePool = true
): Recommendation[] {
  const poolSet = new Set(poolChampionIds)

  const pickedEnemyIds = Object.values(enemyDraft).filter(
    (id): id is string => Boolean(id)
  )
  const pickedEnemies = pickedEnemyIds
    .map((id) => championsById[id])
    .filter(Boolean)

  const laneOpponentId = enemyDraft[userRole]
  const laneOpponent = laneOpponentId ? championsById[laneOpponentId] : null

  const candidates = champions.filter(
    (c) => c.roles.includes(userRole) && !pickedEnemyIds.includes(c.id)
  )

  const adEnemies = pickedEnemies.filter((e) => e.damageType === 'AD')
  const apEnemies = pickedEnemies.filter((e) => e.damageType === 'AP')
  const dashEnemies = pickedEnemies.filter((e) => e.tags.includes('dash'))
  const tankEnemies = pickedEnemies.filter((e) => e.tags.includes('tank'))
  const assassinEnemies = pickedEnemies.filter((e) => e.tags.includes('assassin'))
  const engageEnemies = pickedEnemies.filter((e) => e.tags.includes('engage'))
  const ccHeavyEnemies = pickedEnemies.filter((e) => e.tags.includes('cc-heavy'))

  const scored: (Recommendation & { sortKey: number })[] = candidates.map((candidate) => {
    const inPool = poolSet.has(candidate.id)
    let score = 58 + TIER_BASE_BONUS[candidate.tier] + (candidate.winRate - 50) * 2.2
    let winRateAdjust = 0
    const badges: string[] = []
    const highlights: Recommendation['matchupHighlights'] = []

    if (candidate.primaryRole === userRole) {
      score += 3
    }

    if (laneOpponent) {
      const counterMatch = laneOpponent.counters.find(
        (cnt) => cnt.championId === candidate.id
      )
      if (counterMatch) {
        score += 18 + counterMatch.delta * 2.2
        winRateAdjust += counterMatch.delta
        badges.push(`Counter directo de ${laneOpponent.name}`)
        highlights.push({
          enemyId: laneOpponent.id,
          enemyName: laneOpponent.name,
          impact: 'strong',
          detail: counterMatch.reason,
        })
      }

      const counteredByLane = candidate.counters.find(
        (cnt) => cnt.championId === laneOpponent.id
      )
      if (counteredByLane) {
        score -= 16 + counteredByLane.delta * 2
        winRateAdjust -= counteredByLane.delta
      }
    }

    for (const enemy of pickedEnemies) {
      if (laneOpponent && enemy.id === laneOpponent.id) continue
      const crossCounter = enemy.counters.find((cnt) => cnt.championId === candidate.id)
      if (crossCounter) {
        score += 7
        winRateAdjust += 0.9
        highlights.push({
          enemyId: enemy.id,
          enemyName: enemy.name,
          impact: 'favorable',
          detail: `Favorable frente a ${enemy.name}: ${crossCounter.reason}`,
        })
      }
    }

    if (candidate.tags.includes('anti-dash') && dashEnemies.length >= 2) {
      score += 8 + dashEnemies.length * 2.5
      winRateAdjust += 1.4
      badges.push(`Anti-movilidad (${dashEnemies.length} dashes)`)
      const names = dashEnemies.slice(0, 3).map((e) => e.name).join(', ')
      highlights.push({
        enemyId: dashEnemies[0].id,
        enemyName: names,
        impact: 'strong',
        detail: `Castiga duramente los desplazamientos de ${names}, cortando sus entradas en teamfight.`,
      })
    }

    if (candidate.tags.includes('anti-ad') && adEnemies.length >= 3) {
      score += 10 + (adEnemies.length - 2) * 3
      winRateAdjust += 1.8
      badges.push(`Muro Anti-AD (${adEnemies.length} AD)`)
      const names = adEnemies.slice(0, 3).map((e) => e.name).join(', ')
      highlights.push({
        enemyId: adEnemies[0].id,
        enemyName: names,
        impact: 'strong',
        detail: `Su escalado de armadura neutraliza el alto daño físico de ${names}.`,
      })
    }

    if (candidate.tags.includes('anti-ap') && apEnemies.length >= 2) {
      score += 8 + apEnemies.length * 2.2
      winRateAdjust += 1.4
      badges.push(`Anti-AP (${apEnemies.length} AP)`)
      const names = apEnemies.slice(0, 3).map((e) => e.name).join(', ')
      highlights.push({
        enemyId: apEnemies[0].id,
        enemyName: names,
        impact: 'strong',
        detail: `Mitiga el burst mágico de ${names} con escudos y resistencia mágica natural.`,
      })
    }

    if (candidate.tags.includes('anti-tank') && tankEnemies.length >= 2) {
      score += 8 + tankEnemies.length * 2
      winRateAdjust += 1.3
      badges.push('Destructor de Tanques')
      const names = tankEnemies.slice(0, 2).map((e) => e.name).join(' y ')
      highlights.push({
        enemyId: tankEnemies[0].id,
        enemyName: names,
        impact: 'favorable',
        detail: `Derrite la línea frontal de ${names} gracias a su daño porcentual o verdadero.`,
      })
    }

    if (candidate.tags.includes('anti-assassin') && assassinEnemies.length >= 1) {
      score += 7 + assassinEnemies.length * 2.5
      winRateAdjust += 1.2
      badges.push('Anti-Asesinos')
      const names = assassinEnemies.map((e) => e.name).join(' y ')
      highlights.push({
        enemyId: assassinEnemies[0].id,
        enemyName: names,
        impact: 'favorable',
        detail: `Frena los intentos de asesinato de ${names} y protege a tu equipo en peleas.`,
      })
    }

    if (
      candidate.id === 'morgana' &&
      (ccHeavyEnemies.length >= 2 || engageEnemies.length >= 2)
    ) {
      score += 9
      winRateAdjust += 1.5
      badges.push('Escudo Anti-CC')
      const target = ccHeavyEnemies[0] ?? engageEnemies[0]
      highlights.push({
        enemyId: target.id,
        enemyName: target.name,
        impact: 'strong',
        detail: `El Escudo Negro invalida la iniciación y el control de masas del equipo enemigo.`,
      })
    }

    if (
      candidate.tags.includes('engage') &&
      pickedEnemies.length >= 2 &&
      engageEnemies.length === 0
    ) {
      score += 4
      badges.push('Iniciación clave')
    }

    if (badges.length === 0) {
      if (candidate.tier === 'S+') badges.push(`Meta S+ Parche ${patchVersion}`)
      else if (candidate.tier === 'S') badges.push('Blind Pick Seguro')
      else badges.push('Pick Sólido')
    }

    let summary = ''
    if (pickedEnemies.length === 0) {
      summary = `Pick muy consistente en el meta actual (${candidate.winRate.toFixed(1)}% WR). Destaca por: ${candidate.threatLabel.toLowerCase()}. Selecciona enemigos arriba para afinar los counters.`
    } else if (highlights.length > 0) {
      summary = highlights[0].detail
      if (highlights.length > 1) {
        summary += ` Además, ${highlights[1].detail.charAt(0).toLowerCase()}${highlights[1].detail.slice(1)}`
      }
    } else {
      summary = `Encaja de forma segura contra la composición rival actual aportando ${candidate.threatLabel.toLowerCase()} sin quedar expuesto en fase de líneas.`
    }

    const clampedScore = Math.max(52, Math.min(99, Math.round(score)))
    const projectedWinRate = Number(
      Math.max(47.5, Math.min(58.9, candidate.winRate + winRateAdjust)).toFixed(1)
    )

    // Strong ranking boost for user's Champion Pool when prioritizePool is ON
    const sortKey =
      clampedScore + (prioritizePool && inPool ? 100 : 0) + (inPool ? 4 : 0)

    return {
      champion: candidate,
      score: clampedScore,
      projectedWinRate,
      inPool,
      badges: badges.slice(0, 3),
      summary,
      matchupHighlights: highlights.slice(0, 3),
      sortKey,
    }
  })

  return scored
    .sort((a, b) => b.sortKey - a.sortKey)
    .slice(0, 3)
    .map(({ sortKey: _omit, ...rec }) => rec)
}
