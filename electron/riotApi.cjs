const https = require('node:https')

const PLATFORM_TO_REGIONAL = {
  EUW1: 'europe',
  EUN1: 'europe',
  TR1: 'europe',
  NA1: 'americas',
  LA1: 'americas',
  LA2: 'americas',
  BR1: 'americas',
  KR: 'asia',
  JP1: 'asia',
  OC1: 'sea',
}

const MATCH_ROLE_MAP = {
  TOP: 'top',
  JUNGLE: 'jungle',
  MIDDLE: 'mid',
  BOTTOM: 'adc',
  UTILITY: 'support',
}

function riotGet(hostname, path, apiKey) {
  return new Promise((resolve) => {
    const req = https.request(
      {
        hostname,
        path,
        method: 'GET',
        timeout: 6000,
        headers: {
          'X-Riot-Token': apiKey,
          Accept: 'application/json',
        },
      },
      (res) => {
        let raw = ''
        res.on('data', (chunk) => {
          raw += chunk
        })
        res.on('end', () => {
          let data = null
          try {
            data = raw ? JSON.parse(raw) : null
          } catch {
            data = null
          }
          resolve({ status: res.statusCode || 0, data })
        })
      }
    )

    req.on('timeout', () => {
      req.destroy()
      resolve({ status: 408, data: null })
    })
    req.on('error', () => resolve({ status: 0, data: null }))
    req.end()
  })
}

async function scoutSinglePlayer({ player, apiKey, platformHost, regionalHost, lcuWatcher }) {
  const safeRole = typeof player?.role === 'string' ? player.role : 'mid'
  let puuid = player?.puuid || null
  let summonerName =
    player?.side === 'ally' ? `Aliado (${safeRole.toUpperCase()})` : `Rival (${safeRole.toUpperCase()})`

  // Try resolving summonerName / puuid from local LCU if summonerId is available
  if ((!puuid || summonerName.startsWith('Aliado') || summonerName.startsWith('Rival')) && player.summonerId && lcuWatcher) {
    const sum = await lcuWatcher.getSummonerById(player.summonerId)
    if (sum) {
      puuid = puuid || sum.puuid || null
      summonerName = sum.gameName
        ? `${sum.gameName}${sum.tagLine ? '#' + sum.tagLine : ''}`
        : sum.displayName || summonerName
    }
  }

  if (!puuid) {
    return {
      side: player.side,
      summonerName,
      role: player.role,
      championId: null,
      rank: 'Oculto (SoloQ)',
      winRate: 50,
      gamesPlayed: 0,
      kda: '-',
      streak: 0,
      masteryPoints: 0,
      badges: [],
    }
  }

  // Query Riot Account name if still generic
  const [accountRes, leagueRes, masteryRes, matchesRes] = await Promise.all([
    riotGet(regionalHost, `/riot/account/v1/accounts/by-puuid/${encodeURIComponent(puuid)}`, apiKey),
    riotGet(platformHost, `/lol/league/v4/entries/by-puuid/${encodeURIComponent(puuid)}`, apiKey),
    player.championKey > 0
      ? riotGet(
          platformHost,
          `/lol/champion-mastery/v4/champion-masteries/by-puuid/${encodeURIComponent(puuid)}/by-champion/${player.championKey}`,
          apiKey
        )
      : Promise.resolve({ status: 404, data: null }),
    riotGet(
      regionalHost,
      `/lol/match/v5/matches/by-puuid/${encodeURIComponent(puuid)}/ids?start=0&count=8`,
      apiKey
    ),
  ])

  // Detect invalid/expired API key early
  if (
    accountRes.status === 401 ||
    accountRes.status === 403 ||
    leagueRes.status === 401 ||
    leagueRes.status === 403
  ) {
    return { __authError: true }
  }

  // Detect rate limit early
  if (
    accountRes.status === 429 ||
    leagueRes.status === 429 ||
    masteryRes.status === 429 ||
    matchesRes.status === 429
  ) {
    return { __rateLimited: true }
  }

  if (accountRes.status === 200 && accountRes.data?.gameName) {
    summonerName = `${accountRes.data.gameName}${accountRes.data.tagLine ? '#' + accountRes.data.tagLine : ''}`
  }

  // SoloQ Rank & Winrate
  let rank = 'Sin clasificar'
  let winRate = 50
  let gamesPlayed = 0

  if (leagueRes.status === 200 && Array.isArray(leagueRes.data)) {
    const solo =
      leagueRes.data.find((e) => e.queueType === 'RANKED_SOLO_5x5') || leagueRes.data[0]
    if (solo) {
      rank = `${solo.tier} ${solo.rank} (${solo.leaguePoints} LP)`
      const total = (solo.wins || 0) + (solo.losses || 0)
      gamesPlayed = total
      winRate = total > 0 ? Math.round((solo.wins / total) * 100) : 50
    }
  }

  const masteryPoints =
    masteryRes.status === 200 && masteryRes.data?.championPoints
      ? Number(masteryRes.data.championPoints)
      : 0

  // Inspect up to 6 recent matches for streak, KDA, OTP rate, and Autofill detection
  let streak = 0
  let kda = '-'
  let recentChampGames = 0
  let recentTotal = 0
  const roleCounts = {}

  if (matchesRes.status === 200 && Array.isArray(matchesRes.data) && matchesRes.data.length > 0) {
    const matchIds = matchesRes.data.slice(0, 6)
    const matchDetails = await Promise.all(
      matchIds.map((id) => riotGet(regionalHost, `/lol/match/v5/matches/${encodeURIComponent(id)}`, apiKey))
    )

    if (matchDetails.some((m) => m.status === 429)) {
      return { __rateLimited: true }
    }

    let kills = 0
    let deaths = 0
    let assists = 0
    let streakBroken = false
    let firstWinState = null

    for (const m of matchDetails) {
      if (m.status !== 200 || !m.data?.info?.participants) continue
      const p = m.data.info.participants.find((part) => part.puuid === puuid)
      if (!p) continue

      recentTotal += 1
      kills += p.kills || 0
      deaths += p.deaths || 0
      assists += p.assists || 0

      if (player.championKey > 0 && p.championId === player.championKey) {
        recentChampGames += 1
      }

      const playedRole = MATCH_ROLE_MAP[p.teamPosition]
      if (playedRole) {
        roleCounts[playedRole] = (roleCounts[playedRole] || 0) + 1
      }

      if (!streakBroken) {
        if (firstWinState === null) {
          firstWinState = Boolean(p.win)
          streak = firstWinState ? 1 : -1
        } else if (Boolean(p.win) === firstWinState) {
          streak += firstWinState ? 1 : -1
        } else {
          streakBroken = true
        }
      }
    }

    if (recentTotal > 0) {
      const ratio = ((kills + assists) / Math.max(1, deaths)).toFixed(2)
      kda = `${(kills / recentTotal).toFixed(1)}/${(deaths / recentTotal).toFixed(1)}/${(assists / recentTotal).toFixed(1)} (${ratio})`
    }
  }

  // Compute badges
  const badges = []
  if (masteryPoints >= 100000 || (recentTotal >= 4 && recentChampGames / recentTotal >= 0.6)) {
    badges.push({ type: 'otp', label: 'OTP' })
  }
  if (streak >= 3) {
    badges.push({ type: 'winstreak', label: `Racha +${streak}V` })
  } else if (streak <= -3) {
    badges.push({ type: 'tilted', label: `Tilted (${streak}D)` })
  }
  if (gamesPlayed >= 15 && winRate >= 57) {
    badges.push({ type: 'high_wr', label: `${winRate}% WR` })
  }

  const topPlayedRole = Object.entries(roleCounts).sort((a, b) => b[1] - a[1])[0]
  if (
    topPlayedRole &&
    recentTotal >= 4 &&
    topPlayedRole[0] !== player.role &&
    (roleCounts[player.role] || 0) === 0
  ) {
    badges.push({ type: 'autofill', label: 'Posible Autofill' })
  }

  return {
    side: player.side,
    summonerName,
    role: player.role,
    championId: null,
    championKey: player.championKey,
    rank,
    winRate,
    gamesPlayed,
    kda,
    streak,
    masteryPoints,
    badges,
  }
}

async function scoutLiveLobby({ apiKey, region, players, lcuWatcher }) {
  if (typeof apiKey !== 'string' || !apiKey.trim()) {
    return {
      ok: false,
      isDemo: true,
      message: 'Falta la Riot API Key. Configúrala en Ajustes para consultar perfiles reales.',
      players: [],
    }
  }

  const safeRegion = (typeof region === 'string' && region ? region : 'EUW1').toUpperCase()
  if (!Object.prototype.hasOwnProperty.call(PLATFORM_TO_REGIONAL, safeRegion)) {
    return {
      ok: false,
      isDemo: false,
      message: 'Región inválida.',
      players: [],
    }
  }

  const platformHost = `${safeRegion.toLowerCase()}.api.riotgames.com`
  const regionalHost = `${PLATFORM_TO_REGIONAL[safeRegion]}.api.riotgames.com`
  const safePlayers = Array.isArray(players) ? players : []

  const results = []
  for (const player of safePlayers) {
    if (!player || typeof player !== 'object') continue
    const rep = await scoutSinglePlayer({
      player,
      apiKey: apiKey.trim(),
      platformHost,
      regionalHost,
      lcuWatcher,
    })
    if (rep.__authError) {
      return {
        ok: false,
        isDemo: false,
        message: 'Riot API Key inválida o caducada (HTTP 401/403). Renuévala en developer.riotgames.com.',
        players: [],
      }
    }
    if (rep.__rateLimited) {
      return {
        ok: false,
        isDemo: false,
        message: 'Límite de peticiones de Riot API alcanzado (HTTP 429). Espera unos segundos antes de volver a escanear.',
        players: results,
      }
    }
    results.push(rep)
  }

  return {
    ok: true,
    isDemo: false,
    message: `Scouting completado para ${results.length} jugadores en ${safeRegion}.`,
    players: results,
  }
}

module.exports = {
  scoutLiveLobby,
}
