const { EventEmitter } = require('node:events')
const https = require('node:https')

// Dedicated HTTPS agent scoped ONLY to local Live Client Data API on 127.0.0.1:2999
const liveClientAgent = new https.Agent({
  rejectUnauthorized: false,
  keepAlive: true,
})

function normalizeChampKey(rawChampionName, championName) {
  if (typeof rawChampionName === 'string' && rawChampionName.includes('_')) {
    const parts = rawChampionName.split('_')
    const last = parts[parts.length - 1]
    if (last) return last.toLowerCase()
  }
  if (typeof championName === 'string') {
    return championName.toLowerCase().replace(/[^a-z0-9]/g, '')
  }
  return ''
}

function fetchAllGameData() {
  return new Promise((resolve, reject) => {
    const req = https.request(
      {
        hostname: '127.0.0.1',
        port: 2999,
        path: '/liveclientdata/allgamedata',
        method: 'GET',
        agent: liveClientAgent,
        timeout: 3000,
        headers: {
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
            return resolve(null)
          }
          try {
            resolve(JSON.parse(raw))
          } catch {
            resolve(null)
          }
        })
      }
    )

    req.on('timeout', () => {
      req.destroy(new Error('LiveClient timeout'))
    })
    req.on('error', (err) => reject(err))
    req.end()
  })
}

function parseAllGameData(data) {
  if (!data || !data.activePlayer || !Array.isArray(data.allPlayers)) {
    return null
  }

  const ap = data.activePlayer
  const allPlayers = data.allPlayers

  const matchIdentity = (p) => {
    const eq = (a, b) =>
      Boolean(a) && Boolean(b) && String(a).toLowerCase() === String(b).toLowerCase()
    return eq(p.riotId, ap.riotId)
  }
  const matchSummoner = (p) => {
    const eq = (a, b) =>
      Boolean(a) && Boolean(b) && String(a).toLowerCase() === String(b).toLowerCase()
    return eq(p.summonerName, ap.summonerName)
  }
  const matchGameName = (p) => {
    const eq = (a, b) =>
      Boolean(a) && Boolean(b) && String(a).toLowerCase() === String(b).toLowerCase()
    return eq(p.riotIdGameName, ap.riotIdGameName)
  }

  const myPlayer =
    allPlayers.find(matchIdentity) ||
    allPlayers.find(matchSummoner) ||
    allPlayers.find(matchGameName) ||
    allPlayers[0]
  if (!myPlayer) return null

  const myTeam = myPlayer.team || 'ORDER'

  const mapItems = (items) =>
    Array.isArray(items)
      ? items
          .filter((it) => it && Number(it.itemID) > 0)
          .map((it) => ({
            id: String(it.itemID),
            name: String(it.displayName || ''),
            price: Number(it.price) || 0,
            slot: Number(it.slot) || 0,
          }))
      : []

  const myItems = mapItems(myPlayer.items)

  const mapPlayer = (p) => ({
    championId: normalizeChampKey(p.rawChampionName, p.championName),
    championName: String(p.championName || ''),
    summonerName: String(p.riotIdGameName || p.summonerName || p.championName || ''),
    level: Number(p.level) || 1,
    kills: Number(p.scores?.kills) || 0,
    deaths: Number(p.scores?.deaths) || 0,
    assists: Number(p.scores?.assists) || 0,
    creepScore: Number(p.scores?.creepScore) || 0,
    items: mapItems(p.items),
  })

  const allies = allPlayers
    .filter((p) => p.team === myTeam && p !== myPlayer)
    .map(mapPlayer)

  const enemies = allPlayers
    .filter((p) => p.team !== myTeam)
    .map(mapPlayer)

  return {
    active: true,
    isSimulated: false,
    gameTime: Math.round(Number(data.gameData?.gameTime) || 0),
    gameMode: String(data.gameData?.gameMode || 'CLASSIC'),
    me: {
      championId: normalizeChampKey(myPlayer.rawChampionName, myPlayer.championName),
      championName: String(myPlayer.championName || ''),
      level: Number(ap.level || myPlayer.level) || 1,
      currentGold: Math.floor(Number(ap.currentGold) || 0),
      kills: Number(myPlayer.scores?.kills) || 0,
      deaths: Number(myPlayer.scores?.deaths) || 0,
      assists: Number(myPlayer.scores?.assists) || 0,
      creepScore: Number(myPlayer.scores?.creepScore) || 0,
      items: myItems,
    },
    allies,
    enemies,
  }
}

class LiveClientWatcher extends EventEmitter {
  constructor() {
    super()
    this.snapshot = null
    this.lastJson = ''
    this.timer = null
    this.stopped = false
    this.busy = false
  }

  start() {
    this.stopped = false
    this.tick()
  }

  stop() {
    this.stopped = true
    if (this.timer) {
      clearTimeout(this.timer)
      this.timer = null
    }
  }

  getSnapshot() {
    return this.snapshot
  }

  emitIfChanged(nextSnapshot) {
    this.snapshot = nextSnapshot
    const serialized = JSON.stringify(nextSnapshot)
    if (serialized !== this.lastJson) {
      this.lastJson = serialized
      this.emit('update', nextSnapshot)
    }
  }

  async tick() {
    if (this.stopped) return
    if (this.busy) {
      this.scheduleNext(4500)
      return
    }

    this.busy = true
    try {
      const raw = await fetchAllGameData()
      const parsed = raw ? parseAllGameData(raw) : null
      this.emitIfChanged(parsed)
    } catch {
      this.emitIfChanged(null)
    } finally {
      this.busy = false
    }

    this.scheduleNext(4500)
  }

  scheduleNext(ms) {
    if (this.stopped) return
    if (this.timer) clearTimeout(this.timer)
    this.timer = setTimeout(() => this.tick(), ms)
  }
}

module.exports = {
  LiveClientWatcher,
  fetchAllGameData,
  parseAllGameData,
}
