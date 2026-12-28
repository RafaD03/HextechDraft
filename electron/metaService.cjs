const fs = require('node:fs')
const https = require('node:https')
const path = require('node:path')

const OPGG_HOST = 'lol-api-champion.op.gg'
const CACHE_TTL_MS = 6 * 60 * 60 * 1000 // 6 hours per patch

const ROLE_TO_OPGG = {
  top: 'top',
  jungle: 'jungle',
  mid: 'mid',
  adc: 'adc',
  support: 'support',
}

const OPGG_TO_ROLE = {
  TOP: 'top',
  JUNGLE: 'jungle',
  MID: 'mid',
  ADC: 'adc',
  SUPPORT: 'support',
}

const TREE_ID_TO_KEY = {
  8000: 'precision',
  8100: 'domination',
  8200: 'sorcery',
  8300: 'inspiration',
  8400: 'resolve',
}

const SHARD_ID_TO_KEY = {
  5008: 'adaptive',
  5005: 'attack_speed',
  5007: 'ability_haste',
  5010: 'move_speed',
  5001: 'health_scaling',
  5011: 'health_flat',
  5013: 'tenacity',
}

const SPELL_NUM_TO_ID = {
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

// Low-cost component item IDs we skip when picking completed situational items from last_items
const COMPONENT_ITEM_IDS = new Set([
  '1001', '1004', '1006', '1011', '1018', '1026', '1027', '1028', '1029', '1031',
  '1033', '1036', '1037', '1038', '1042', '1043', '1052', '1053', '1054', '1055',
  '1056', '1057', '1058', '1082', '1083', '2003', '2031', '2055', '3044', '3051',
  '3057', '3067', '3070', '3076', '3077', '3082', '3086', '3108', '3113', '3114',
  '3123', '3133', '3134', '3145', '3147', '3155', '3211', '3802', '3803', '3916',
  '6660', '6670', '2020', '2021', '2022', '3024', '3066', '3140', '4630', '4632',
])

const BOOT_IDS = new Set(['3006', '3020', '3047', '3111', '3158', '3009', '3117', '3005'])

function mapOpggTier(tierNum, winRatePct) {
  if (tierNum === 0) return 'S+'
  if (tierNum === 1) return winRatePct >= 52.0 ? 'S+' : 'S'
  if (tierNum === 2) return 'S'
  if (tierNum === 3) return 'A'
  return 'B'
}

function httpsGetJson(urlPath) {
  return new Promise((resolve, reject) => {
    const req = https.request(
      {
        hostname: OPGG_HOST,
        path: urlPath,
        method: 'GET',
        timeout: 8000,
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36',
          Accept: 'application/json',
        },
      },
      (res) => {
        let raw = ''
        res.on('data', (chunk) => {
          raw += chunk
        })
        res.on('end', () => {
          if (res.statusCode < 200 || res.statusCode >= 300 || !raw) {
            return reject(new Error(`OP.GG HTTP ${res.statusCode}`))
          }
          try {
            resolve(JSON.parse(raw))
          } catch (err) {
            reject(err)
          }
        })
      }
    )

    req.on('timeout', () => {
      req.destroy(new Error('OP.GG timeout'))
    })
    req.on('error', (err) => reject(err))
    req.end()
  })
}

function sanitizePatchVersion(patchVersion) {
  const raw = typeof patchVersion === 'string' ? patchVersion.trim() : ''
  if (raw === 'latest' || /^\d+\.\d+(\.\d+)?$/.test(raw)) {
    return raw
  }
  return 'latest'
}

function getCacheFilePath(baseDir, patchVersion, fileName) {
  const cacheRoot = path.resolve(baseDir, 'meta-cache')
  const safePatch = sanitizePatchVersion(patchVersion)
  const targetFile = path.resolve(cacheRoot, safePatch, fileName)
  if (!targetFile.startsWith(cacheRoot + path.sep)) {
    throw new Error('Ruta de caché inválida')
  }
  return targetFile
}

async function readCache(filePath) {
  try {
    const raw = await fs.promises.readFile(filePath, 'utf8')
    const parsed = JSON.parse(raw)
    if (!parsed || !parsed.cachedAt || !parsed.data) return null
    if (Date.now() - parsed.cachedAt > CACHE_TTL_MS) return null
    return parsed.data
  } catch {
    return null
  }
}

async function writeCache(filePath, data) {
  try {
    const dir = path.dirname(filePath)
    await fs.promises.mkdir(dir, { recursive: true })
    const tmpFile = `${filePath}.${process.pid}.${Date.now()}.tmp`
    await fs.promises.writeFile(
      tmpFile,
      JSON.stringify({ cachedAt: Date.now(), data }),
      'utf8'
    )
    await fs.promises.rename(tmpFile, filePath)
  } catch {
    // Ignore disk write issues
  }
}

function parseTierListPayload(rawData, patchVersion) {
  const list = Array.isArray(rawData?.data) ? rawData.data : []
  if (list.length === 0) return null
  const byChampionKey = {}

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
            .filter((c) => c && Number(c.champion_id) > 0 && Number(c.play) >= 15)
            .slice(0, 3)
            .map((c) => {
              const play = Number(c.play) || 0
              const champWins = Number(c.win) || 0
              const counterWinRate =
                play > 0 ? Number((((play - champWins) / play) * 100).toFixed(1)) : 50
              const delta = Number(Math.max(0.5, counterWinRate - 50).toFixed(1))
              return {
                championKey: Number(c.champion_id),
                winRate: counterWinRate,
                delta,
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
    const avgTier = mapOpggTier(Number(avg.tier ?? 3), avgWr)

    byChampionKey[champKey] = {
      championKey: champKey,
      roles: roleEntries.map((r) => r.role),
      primaryRole: roleEntries[0]?.role || null,
      winRate: roleEntries[0]?.winRate ?? avgWr,
      pickRate: roleEntries[0]?.pickRate ?? avgPr,
      banRate: roleEntries[0]?.banRate ?? avgBr,
      tier: roleEntries[0]?.tier ?? avgTier,
      byRole: Object.fromEntries(roleEntries.map((r) => [r.role, r])),
    }
  }

  if (Object.keys(byChampionKey).length === 0) return null

  return {
    source: 'op.gg',
    patchVersion,
    updatedAt: Date.now(),
    byChampionKey,
  }
}

function normalizeRuneEntry(r) {
  if (!r) return null
  const primaryTree = TREE_ID_TO_KEY[Number(r.primary_page_id)] || 'precision'
  const secondaryTree = TREE_ID_TO_KEY[Number(r.secondary_page_id)] || 'resolve'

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

  const shardIds = [
    SHARD_ID_TO_KEY[statIdsRaw[0]] || 'attack_speed',
    SHARD_ID_TO_KEY[statIdsRaw[1]] || 'adaptive',
    SHARD_ID_TO_KEY[statIdsRaw[2]] || 'health_scaling',
  ]

  const play = Number(r.play) || 0
  const win = Number(r.win) || 0
  const winRate = play > 0 ? Number(((win / play) * 100).toFixed(1)) : 50
  const pickRate = Number(((Number(r.pick_rate) || 0) * 100).toFixed(1))

  return {
    primaryTree,
    keystoneId: primaryIdsRaw[0],
    primaryRuneIds: [primaryIdsRaw[1], primaryIdsRaw[2], primaryIdsRaw[3]],
    secondaryTree,
    secondaryRuneIds: [secondaryIdsRaw[0], secondaryIdsRaw[1]],
    shardIds,
    play,
    winRate,
    pickRate,
  }
}

function parseChampionMetaPayload(rawData, championKey, role, patchVersion) {
  const data = rawData?.data
  if (!data) return null

  const positions = Array.isArray(data.summary?.positions) ? data.summary.positions : []
  const posObj =
    positions.find(
      (p) => OPGG_TO_ROLE[String(p.name || '').toUpperCase()] === role
    ) || positions[0]

  const stats = posObj?.stats || data.summary?.average_stats || {}
  const winRate = Number(((Number(stats.win_rate) || 0.5) * 100).toFixed(1))
  const pickRate = Number(((Number(stats.pick_rate) || 0) * 100).toFixed(1))
  const banRate = Number(((Number(stats.ban_rate) || 0) * 100).toFixed(1))
  const tierNum = Number(stats.tier_data?.tier ?? data.summary?.average_stats?.tier ?? 3)
  const tier = mapOpggTier(tierNum, winRate)

  // 1. Boots
  const bootsList = Array.isArray(data.boots) ? data.boots : []
  const topBootId = bootsList[0]?.ids?.[0] ? String(bootsList[0].ids[0]) : null

  // 2. Core Items (ordered 3-item core with highest pickrate/games)
  const coreList = Array.isArray(data.core_items) ? data.core_items : []
  const coreItems =
    Array.isArray(coreList[0]?.ids) && coreList[0].ids.length > 0
      ? coreList[0].ids.map(String)
      : []

  // 3. Situational items from last_items excluding core items, boots & cheap components
  const coreSet = new Set(coreItems)
  const lastItems = Array.isArray(data.last_items) ? data.last_items : []
  const situationalItems = []
  for (const entry of lastItems) {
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

  // 4. Skill Order (levels 1-3 + main max order R > X > Y > Z)
  const masteries = Array.isArray(data.skill_masteries) ? data.skill_masteries : []
  const topMastery = masteries[0]
  const rawMax = Array.isArray(topMastery?.ids)
    ? topMastery.ids.filter((k) => ['Q', 'W', 'E'].includes(k))
    : []
  const rawOrder = Array.isArray(topMastery?.builds?.[0]?.order)
    ? topMastery.builds[0].order.filter((k) => ['Q', 'W', 'E'].includes(k))
    : []

  const maxBasics = rawMax.length === 3 ? rawMax : null
  const firstThreeLevels =
    rawOrder.length >= 3
      ? [rawOrder[0], rawOrder[1], rawOrder[2]]
      : maxBasics
        ? [maxBasics[0], maxBasics[1], maxBasics[2]]
        : null

  const skillOrder =
    maxBasics && firstThreeLevels
      ? {
          firstThreeLevels,
          maxOrder: ['R', ...maxBasics],
          shortOrder: `${maxBasics[0]} > ${maxBasics[1]} > ${maxBasics[2]}`,
          pickRate: Number(((Number(topMastery?.pick_rate) || 0) * 100).toFixed(1)),
        }
      : null

  // 5. Summoner Spells
  const spellsList = Array.isArray(data.summoner_spells) ? data.summoner_spells : []
  const topSpellIds = Array.isArray(spellsList[0]?.ids)
    ? spellsList[0].ids.map((n) => SPELL_NUM_TO_ID[Number(n)]).filter(Boolean)
    : []
  const summonerSpellIds =
    topSpellIds.length >= 2 ? [topSpellIds[0], topSpellIds[1]] : null

  // 6. Real Rune Pages (up to 3 distinct pages: most played + alternative keystones/highest WR)
  const runesList = Array.isArray(data.runes) ? data.runes : []
  const parsedRunes = runesList.map(normalizeRuneEntry).filter(Boolean)

  // Also check rune_pages builds if runes array has fewer than 2 distinct entries
  if (parsedRunes.length < 2 && Array.isArray(data.rune_pages)) {
    for (const grp of data.rune_pages) {
      if (Array.isArray(grp.builds) && grp.builds[0]) {
        const norm = normalizeRuneEntry(grp.builds[0])
        if (norm) parsedRunes.push(norm)
      }
    }
  }

  const uniqueRunes = []
  const seenRuneSig = new Set()
  for (const r of parsedRunes) {
    const sig = `${r.keystoneId}:${r.primaryRuneIds.join(',')}:${r.secondaryRuneIds.join(',')}`
    if (seenRuneSig.has(sig)) continue
    seenRuneSig.add(sig)
    uniqueRunes.push(r)
    if (uniqueRunes.length >= 3) break
  }

  // 7. Real Top 3 Counters (from posObj.counters or data.counters sorted by lowest champion WR)
  let rawCounters = Array.isArray(posObj?.counters) ? posObj.counters : []
  if (rawCounters.length < 3 && Array.isArray(data.counters)) {
    rawCounters = [...data.counters]
      .filter((c) => c && Number(c.play) >= 30)
      .sort((a, b) => a.win / a.play - b.win / b.play)
      .slice(0, 3)
  }

  const counters = rawCounters
    .filter((c) => c && Number(c.champion_id) > 0 && Number(c.play) >= 10)
    .slice(0, 3)
    .map((c) => {
      const play = Number(c.play) || 0
      const champWins = Number(c.win) || 0
      const counterWinRate =
        play > 0 ? Number((((play - champWins) / play) * 100).toFixed(1)) : 50
      const delta = Number(Math.max(0.5, counterWinRate - 50).toFixed(1))
      return {
        championKey: Number(c.champion_id),
        winRate: counterWinRate,
        delta,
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
    bootsId: topBootId,
    coreItems,
    situationalItems,
    skillOrder,
    summonerSpellIds,
    runePages: uniqueRunes,
    counters,
  }
}

class MetaService {
  constructor(cacheBaseDir) {
    this.cacheBaseDir = cacheBaseDir
    this.memTierList = new Map()
    this.memChampions = new Map()
    this.inFlight = new Map()
  }

  _getFreshMem(map, key) {
    const entry = map.get(key)
    if (!entry) return null
    if (Date.now() - entry.cachedAt > CACHE_TTL_MS) {
      map.delete(key)
      return null
    }
    return entry.data
  }

  async getTierList(patchVersion) {
    const key = sanitizePatchVersion(patchVersion)
    const memHit = this._getFreshMem(this.memTierList, key)
    if (memHit) return memHit

    const flightKey = `tierlist:${key}`
    if (this.inFlight.has(flightKey)) {
      return this.inFlight.get(flightKey)
    }

    const promise = (async () => {
      const cacheFile = getCacheFilePath(this.cacheBaseDir, key, 'tierlist.json')
      const cached = await readCache(cacheFile)
      if (cached && cached.byChampionKey && Object.keys(cached.byChampionKey).length > 0) {
        this.memTierList.set(key, { cachedAt: Date.now(), data: cached })
        return cached
      }

      const raw = await httpsGetJson('/api/global/champions/ranked?tier=emerald_plus')
      const parsed = parseTierListPayload(raw, key)
      if (parsed) {
        await writeCache(cacheFile, parsed)
        this.memTierList.set(key, { cachedAt: Date.now(), data: parsed })
      }
      return parsed
    })().finally(() => {
      this.inFlight.delete(flightKey)
    })

    this.inFlight.set(flightKey, promise)
    return promise
  }

  async getChampionMeta(championKey, role, patchVersion) {
    const numKey = Number(championKey)
    if (!Number.isInteger(numKey) || numKey <= 0) return null
    const opggRole = ROLE_TO_OPGG[role]
    if (!opggRole) return null

    const patch = sanitizePatchVersion(patchVersion)
    const memKey = `${patch}:${numKey}:${opggRole}`
    const memHit = this._getFreshMem(this.memChampions, memKey)
    if (memHit) return memHit

    const flightKey = `champ:${memKey}`
    if (this.inFlight.has(flightKey)) {
      return this.inFlight.get(flightKey)
    }

    const promise = (async () => {
      const cacheFile = getCacheFilePath(
        this.cacheBaseDir,
        patch,
        `champ_${numKey}_${opggRole}.json`
      )
      const cached = await readCache(cacheFile)
      if (cached) {
        this.memChampions.set(memKey, { cachedAt: Date.now(), data: cached })
        return cached
      }

      const raw = await httpsGetJson(
        `/api/global/champions/ranked/${numKey}/${opggRole}?tier=emerald_plus`
      )
      const parsed = parseChampionMetaPayload(raw, numKey, opggRole, patch)
      if (parsed) {
        await writeCache(cacheFile, parsed)
        this.memChampions.set(memKey, { cachedAt: Date.now(), data: parsed })
      }
      return parsed
    })().finally(() => {
      this.inFlight.delete(flightKey)
    })

    this.inFlight.set(flightKey, promise)
    return promise
  }
}

module.exports = {
  MetaService,
  parseTierListPayload,
  parseChampionMetaPayload,
}
