import type {
  Champion,
  ChampionLiveMeta,
  CounterInfo,
  DDragonAssets,
  MetaRuneOption,
  MetaTierListData,
  Role,
  RuneTreeId,
  StatShardId,
  Tier,
} from '../types/lol'

const OPGG_TO_ROLE: Record<string, Role> = {
  TOP: 'top',
  JUNGLE: 'jungle',
  MID: 'mid',
  ADC: 'adc',
  SUPPORT: 'support',
}

const TREE_ID_TO_KEY: Record<number, RuneTreeId> = {
  8000: 'precision',
  8100: 'domination',
  8200: 'sorcery',
  8300: 'inspiration',
  8400: 'resolve',
}

const SHARD_ID_TO_KEY: Record<number, StatShardId> = {
  5008: 'adaptive',
  5005: 'attack_speed',
  5007: 'ability_haste',
  5010: 'move_speed',
  5001: 'health_scaling',
  5011: 'health_flat',
  5013: 'tenacity',
}

const SPELL_NUM_TO_ID: Record<number, string> = {
  1: 'SummonerBoost',
  3: 'SummonerExhaust',
  4: 'SummonerFlash',
  6: 'SummonerHaste',
  7: 'SummonerHeal',
  11: 'SummonerSmite',
  12: 'SummonerTeleport',
  14: 'SummonerDot',
  21: 'SummonerBarrier',
}

const COMPONENT_ITEM_IDS = new Set([
  '1001', '1004', '1006', '1011', '1018', '1026', '1027', '1028', '1029', '1031',
  '1033', '1036', '1037', '1038', '1042', '1043', '1052', '1053', '1054', '1055',
  '1056', '1057', '1058', '1082', '1083', '2003', '2031', '2055', '3044', '3051',
  '3057', '3067', '3070', '3076', '3077', '3082', '3086', '3108', '3113', '3114',
  '3123', '3133', '3134', '3145', '3147', '3155', '3211', '3802', '3803', '3916',
  '6660', '6670', '2020', '2021', '2022', '3024', '3066', '3140', '4630', '4632',
])

const BOOT_IDS = new Set(['3006', '3020', '3047', '3111', '3158', '3009', '3117', '3005'])

const webChampCache = new Map<string, ChampionLiveMeta>()

function mapOpggTier(tierNum: number, winRatePct: number): Tier {
  if (tierNum === 0) return 'S+'
  if (tierNum === 1) return winRatePct >= 52.0 ? 'S+' : 'S'
  if (tierNum === 2) return 'S'
  if (tierNum === 3) return 'A'
  return 'B'
}

// Web dev fallback parser via Vite proxy (/api/opgg)
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function parseWebTierList(raw: any, patchVersion: string): MetaTierListData | null {
  const list = Array.isArray(raw?.data) ? raw.data : []
  if (list.length === 0) return null
  const byChampionKey: MetaTierListData['byChampionKey'] = {}

  for (const item of list) {
    const champKey = Number(item.id)
    if (!champKey) continue
    const positions = Array.isArray(item.positions) ? item.positions : []
    const roleEntries = []

    for (const pos of positions) {
      const role = OPGG_TO_ROLE[String(pos.name || '').toUpperCase()]
      if (!role || !pos.stats) continue
      const winRate = Number(((Number(pos.stats.win_rate) || 0.5) * 100).toFixed(1))
      const pickRate = Number(((Number(pos.stats.pick_rate) || 0) * 100).toFixed(1))
      const banRate = Number(((Number(pos.stats.ban_rate) || 0) * 100).toFixed(1))
      const tierNum = Number(pos.stats.tier_data?.tier ?? item.average_stats?.tier ?? 3)
      const tier = mapOpggTier(tierNum, winRate)

      const counters = Array.isArray(pos.counters)
        ? pos.counters
            .filter(
              (c: { champion_id?: number; play?: number }) =>
                c && Number(c.champion_id) > 0 && Number(c.play) >= 15
            )
            .slice(0, 3)
            .map((c: { champion_id: number; play: number; win: number }) => {
              const play = Number(c.play) || 0
              const champWins = Number(c.win) || 0
              const counterWinRate =
                play > 0 ? Number((((play - champWins) / play) * 100).toFixed(1)) : 50
              return {
                championKey: Number(c.champion_id),
                winRate: counterWinRate,
                delta: Number(Math.max(0.5, counterWinRate - 50).toFixed(1)),
                games: play,
              }
            })
        : []

      roleEntries.push({
        role,
        play: Number(pos.stats.play) || 0,
        winRate,
        pickRate,
        banRate,
        tier,
        counters,
      })
    }

    roleEntries.sort((a, b) => b.play - a.play)
    const avg = item.average_stats || {}
    const avgWr = Number(((Number(avg.win_rate) || 0.5) * 100).toFixed(1))
    const avgPr = Number(((Number(avg.pick_rate) || 0) * 100).toFixed(1))
    const avgBr = Number(((Number(avg.ban_rate) || 0) * 100).toFixed(1))

    byChampionKey[champKey] = {
      championKey: champKey,
      roles: roleEntries.map((r) => r.role),
      primaryRole: roleEntries[0]?.role ?? null,
      winRate: roleEntries[0]?.winRate ?? avgWr,
      pickRate: roleEntries[0]?.pickRate ?? avgPr,
      banRate: roleEntries[0]?.banRate ?? avgBr,
      tier: roleEntries[0]?.tier ?? mapOpggTier(Number(avg.tier ?? 3), avgWr),
      byRole: Object.fromEntries(roleEntries.map((r) => [r.role, r])),
    }
  }

  return {
    source: 'op.gg',
    patchVersion,
    updatedAt: Date.now(),
    byChampionKey,
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function normalizeRuneEntry(r: any): MetaRuneOption | null {
  if (!r) return null
  const primaryIdsRaw = Array.isArray(r.primary_rune_ids)
    ? r.primary_rune_ids.map(Number)
    : String(r.primary_rune_ids || '')
        .trim()
        .split(/\s+/)
        .map(Number)
        .filter(Boolean)

  const secondaryIdsRaw = Array.isArray(r.secondary_rune_ids)
    ? r.secondary_rune_ids.map(Number)
    : String(r.secondary_rune_ids || '')
        .trim()
        .split(/\s+/)
        .map(Number)
        .filter(Boolean)

  const statIdsRaw = Array.isArray(r.stat_mod_ids)
    ? r.stat_mod_ids.map(Number)
    : String(r.stat_mod_ids || '')
        .trim()
        .split(/\s+/)
        .map(Number)
        .filter(Boolean)

  if (primaryIdsRaw.length < 4 || secondaryIdsRaw.length < 2) return null

  const play = Number(r.play) || 0
  const win = Number(r.win) || 0
  return {
    primaryTree: TREE_ID_TO_KEY[Number(r.primary_page_id)] || 'precision',
    keystoneId: primaryIdsRaw[0],
    primaryRuneIds: [primaryIdsRaw[1], primaryIdsRaw[2], primaryIdsRaw[3]],
    secondaryTree: TREE_ID_TO_KEY[Number(r.secondary_page_id)] || 'resolve',
    secondaryRuneIds: [secondaryIdsRaw[0], secondaryIdsRaw[1]],
    shardIds: [
      SHARD_ID_TO_KEY[statIdsRaw[0]] || 'attack_speed',
      SHARD_ID_TO_KEY[statIdsRaw[1]] || 'adaptive',
      SHARD_ID_TO_KEY[statIdsRaw[2]] || 'health_scaling',
    ],
    play,
    winRate: play > 0 ? Number(((win / play) * 100).toFixed(1)) : 50,
    pickRate: Number(((Number(r.pick_rate) || 0) * 100).toFixed(1)),
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function parseWebChampionMeta(raw: any, championKey: number, role: Role, patchVersion: string): ChampionLiveMeta | null {
  const data = raw?.data
  if (!data) return null

  const positions = Array.isArray(data.summary?.positions) ? data.summary.positions : []
  const posObj =
    positions.find(
      (p: { name?: string }) => OPGG_TO_ROLE[String(p.name || '').toUpperCase()] === role
    ) || positions[0]

  const stats = posObj?.stats || data.summary?.average_stats || {}
  const winRate = Number(((Number(stats.win_rate) || 0.5) * 100).toFixed(1))
  const pickRate = Number(((Number(stats.pick_rate) || 0) * 100).toFixed(1))
  const banRate = Number(((Number(stats.ban_rate) || 0) * 100).toFixed(1))
  const tier = mapOpggTier(
    Number(stats.tier_data?.tier ?? data.summary?.average_stats?.tier ?? 3),
    winRate
  )

  const bootsId = data.boots?.[0]?.ids?.[0] ? String(data.boots[0].ids[0]) : null
  const coreItems: string[] = Array.isArray(data.core_items?.[0]?.ids)
    ? data.core_items[0].ids.map(String)
    : []

  const coreSet = new Set(coreItems)
  const situationalItems: ChampionLiveMeta['situationalItems'] = []
  for (const entry of Array.isArray(data.last_items) ? data.last_items : []) {
    const id = entry?.ids?.[0] ? String(entry.ids[0]) : null
    if (!id || coreSet.has(id) || BOOT_IDS.has(id) || COMPONENT_ITEM_IDS.has(id)) continue
    if (situationalItems.some((s) => s.id === id)) continue
    const play = Number(entry.play) || 0
    const win = Number(entry.win) || 0
    situationalItems.push({
      id,
      pickRate: Number(((Number(entry.pick_rate) || 0) * 100).toFixed(1)),
      winRate: play > 0 ? Number(((win / play) * 100).toFixed(1)) : 50,
    })
    if (situationalItems.length >= 4) break
  }

  const topMastery = data.skill_masteries?.[0]
  const rawMax = Array.isArray(topMastery?.ids)
    ? (topMastery.ids.filter((k: string) => ['Q', 'W', 'E'].includes(k)) as ('Q' | 'W' | 'E')[])
    : []
  const rawOrder = Array.isArray(topMastery?.builds?.[0]?.order)
    ? (topMastery.builds[0].order.filter((k: string) =>
        ['Q', 'W', 'E'].includes(k)
      ) as ('Q' | 'W' | 'E')[])
    : []

  const skillOrder =
    rawMax.length === 3
      ? {
          firstThreeLevels: (rawOrder.length >= 3
            ? [rawOrder[0], rawOrder[1], rawOrder[2]]
            : [rawMax[0], rawMax[1], rawMax[2]]) as [
            'Q' | 'W' | 'E',
            'Q' | 'W' | 'E',
            'Q' | 'W' | 'E',
          ],
          maxOrder: ['R', rawMax[0], rawMax[1], rawMax[2]] as (
            | 'R'
            | 'Q'
            | 'W'
            | 'E'
          )[],
          shortOrder: `${rawMax[0]} > ${rawMax[1]} > ${rawMax[2]}`,
          pickRate: Number(((Number(topMastery?.pick_rate) || 0) * 100).toFixed(1)),
        }
      : null

  const topSpells = Array.isArray(data.summoner_spells?.[0]?.ids)
    ? data.summoner_spells[0].ids
        .map((n: number) => SPELL_NUM_TO_ID[Number(n)])
        .filter(Boolean)
    : []
  const summonerSpellIds: [string, string] | null =
    topSpells.length >= 2 ? [topSpells[0], topSpells[1]] : null

  const parsedRunes: MetaRuneOption[] = (Array.isArray(data.runes) ? data.runes : [])
    .map(normalizeRuneEntry)
    .filter((entry: MetaRuneOption | null): entry is MetaRuneOption => entry !== null)

  if (parsedRunes.length < 2 && Array.isArray(data.rune_pages)) {
    for (const grp of data.rune_pages) {
      if (Array.isArray(grp.builds) && grp.builds[0]) {
        const norm = normalizeRuneEntry(grp.builds[0])
        if (norm) parsedRunes.push(norm)
      }
    }
  }

  const runePages: MetaRuneOption[] = []
  const seenRune = new Set<string>()
  for (const r of parsedRunes) {
    const sig = `${r.keystoneId}:${r.primaryRuneIds.join(',')}:${r.secondaryRuneIds.join(',')}`
    if (seenRune.has(sig)) continue
    seenRune.add(sig)
    runePages.push(r)
    if (runePages.length >= 3) break
  }

  let rawCounters = Array.isArray(posObj?.counters) ? posObj.counters : []
  if (rawCounters.length < 3 && Array.isArray(data.counters)) {
    rawCounters = [...data.counters]
      .filter((c: { play?: number }) => c && Number(c.play) >= 30)
      .sort(
        (a: { win: number; play: number }, b: { win: number; play: number }) =>
          (Number(a.win) || 0) / (Number(a.play) || 1) -
          (Number(b.win) || 0) / (Number(b.play) || 1)
      )
      .slice(0, 3)
  }

  const counters = rawCounters
    .filter((c: { champion_id?: number; play?: number }) => c && Number(c.champion_id) > 0 && Number(c.play) >= 10)
    .slice(0, 3)
    .map((c: { champion_id: number; play: number; win: number }) => {
      const play = Number(c.play) || 0
      const champWins = Number(c.win) || 0
      const counterWinRate =
        play > 0 ? Number((((play - champWins) / play) * 100).toFixed(1)) : 50
      return {
        championKey: Number(c.champion_id),
        winRate: counterWinRate,
        delta: Number(Math.max(0.5, counterWinRate - 50).toFixed(1)),
        games: play,
      }
    })

  return {
    source: 'op.gg',
    patchVersion,
    championKey,
    role,
    winRate,
    pickRate,
    banRate,
    tier,
    bootsId,
    coreItems,
    situationalItems,
    skillOrder,
    summonerSpellIds,
    runePages,
    counters,
  }
}

export async function fetchLiveTierListMeta(
  patchVersion: string
): Promise<MetaTierListData | null> {
  if (window.hextechElectron?.getMetaTierList) {
    try {
      return await window.hextechElectron.getMetaTierList(patchVersion)
    } catch {
      return null
    }
  }

  // Web dev mode via Vite proxy with patch-keyed sessionStorage cache
  const cacheKey = `hextechdraft_meta_tierlist_${patchVersion}`
  try {
    const cached = sessionStorage.getItem(cacheKey)
    if (cached) {
      const parsed = JSON.parse(cached) as MetaTierListData
      if (
        parsed &&
        typeof parsed === 'object' &&
        parsed.byChampionKey &&
        typeof parsed.byChampionKey === 'object'
      ) {
        return parsed
      }
    }
  } catch {
    // Ignore storage issues
  }

  try {
    const res = await fetch('/api/opgg/api/global/champions/ranked?tier=emerald_plus')
    if (!res.ok) return null
    const raw = await res.json()
    const parsed = parseWebTierList(raw, patchVersion)
    if (parsed) {
      try {
        sessionStorage.setItem(cacheKey, JSON.stringify(parsed))
      } catch {
        // Ignore quota
      }
    }
    return parsed
  } catch {
    return null
  }
}

export async function fetchLiveChampionMeta(
  championKey: number,
  role: Role,
  patchVersion: string
): Promise<ChampionLiveMeta | null> {
  if (!championKey) return null

  if (window.hextechElectron?.getChampionMeta) {
    try {
      return await window.hextechElectron.getChampionMeta({
        championKey,
        role,
        patchVersion,
      })
    } catch {
      return null
    }
  }

  const memKey = `${patchVersion}:${championKey}:${role}`
  if (webChampCache.has(memKey)) {
    return webChampCache.get(memKey)!
  }

  try {
    const res = await fetch(
      `/api/opgg/api/global/champions/ranked/${championKey}/${role}?tier=emerald_plus`
    )
    if (!res.ok) return null
    const raw = await res.json()
    const parsed = parseWebChampionMeta(raw, championKey, role, patchVersion)
    if (parsed) {
      webChampCache.set(memKey, parsed)
    }
    return parsed
  } catch {
    return null
  }
}

/**
 * Merges real live OP.GG Tier List stats & counters across all 173 champions in DDragonAssets
 */
export function applyTierListMetaToAssets(
  assets: DDragonAssets,
  tierMeta: MetaTierListData
): DDragonAssets {
  const updatedChampions: Champion[] = assets.champions.map((champ) => {
    const live = tierMeta.byChampionKey[champ.numericKey]
    if (!live) return champ

    const mergedRoles = live.roles.length > 0 ? live.roles : champ.roles
    const primaryRole = live.primaryRole ?? champ.primaryRole
    const primaryRoleStats = live.byRole[primaryRole]

    // Replace counters with real OP.GG matchup counters when available
    let nextCounters = champ.counters
    if (primaryRoleStats && primaryRoleStats.counters.length > 0) {
      const mapped: CounterInfo[] = []
      const seenIds = new Set<string>()
      for (const c of primaryRoleStats.counters) {
        const counterChamp = assets.championsByKey[c.championKey]
        if (!counterChamp || seenIds.has(counterChamp.id)) continue
        seenIds.add(counterChamp.id)
        const existingCurated = champ.counters.find(
          (ex) => ex.championId === counterChamp.id
        )
        mapped.push({
          championId: counterChamp.id,
          winRate: c.winRate,
          delta: c.delta,
          difficulty:
            counterChamp.difficulty === 'Baja'
              ? 'Fácil'
              : counterChamp.difficulty === 'Media'
                ? 'Media'
                : 'Alta',
          reason:
            existingCurated?.reason ||
            `Counter real del parche (${c.winRate.toFixed(1)}% WR en ${c.games.toLocaleString('es-ES')} partidas frente a ${champ.name}).`,
        })
        if (mapped.length >= 3) break
      }
      if (mapped.length > 0 && mapped.length < 3) {
        for (const fallback of champ.counters) {
          if (seenIds.has(fallback.championId)) continue
          seenIds.add(fallback.championId)
          mapped.push(fallback)
          if (mapped.length >= 3) break
        }
      }
      if (mapped.length === 3) {
        nextCounters = [mapped[0], mapped[1], mapped[2]]
      }
    }

    return {
      ...champ,
      roles: mergedRoles,
      primaryRole,
      winRate: live.winRate,
      pickRate: live.pickRate,
      banRate: live.banRate,
      tier: live.tier,
      counters: nextCounters,
    }
  })

  return {
    ...assets,
    champions: updatedChampions,
    championsById: Object.fromEntries(updatedChampions.map((c) => [c.id, c])),
    championsByKey: Object.fromEntries(
      updatedChampions.filter((c) => c.numericKey > 0).map((c) => [c.numericKey, c])
    ),
  }
}
