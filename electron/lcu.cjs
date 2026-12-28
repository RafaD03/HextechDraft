const { execFile } = require('node:child_process')
const { EventEmitter } = require('node:events')
const fs = require('node:fs')
const https = require('node:https')
const path = require('node:path')

// Dedicated HTTPS agent scoped ONLY to local 127.0.0.1 League Client self-signed cert
const lcuHttpsAgent = new https.Agent({
  rejectUnauthorized: false,
  keepAlive: true,
})

const POSITION_MAP = {
  top: 'top',
  jungle: 'jungle',
  middle: 'mid',
  mid: 'mid',
  bottom: 'adc',
  bot: 'adc',
  utility: 'support',
  support: 'support',
}

const MATCH_LANE_MAP = {
  TOP: 'top',
  JUNGLE: 'jungle',
  MIDDLE: 'mid',
  MID: 'mid',
  BOTTOM: 'adc',
  UTILITY: 'support',
  SUPPORT: 'support',
}

const DEFAULT_ROLES = ['top', 'jungle', 'mid', 'adc', 'support']

let wmicUnavailable = false
let lockfileMissCount = 0

function execAsync(file, args, timeout = 3000) {
  return new Promise((resolve) => {
    execFile(
      file,
      args,
      { timeout, windowsHide: true, maxBuffer: 1024 * 1024 },
      (err, stdout) => {
        if (err) {
          if (file === 'wmic' && err.code === 'ENOENT') {
            wmicUnavailable = true
          }
          return resolve('')
        }
        if (!stdout) return resolve('')
        resolve(String(stdout))
      }
    )
  })
}

async function detectFromProcess() {
  if (process.platform !== 'win32') return null

  let cmdLine = await execAsync('powershell.exe', [
    '-NoProfile',
    '-NonInteractive',
    '-Command',
    "(Get-CimInstance Win32_Process -Filter \"Name='LeagueClientUx.exe'\" -ErrorAction SilentlyContinue | Select-Object -First 1 -ExpandProperty CommandLine)",
  ])

  if (!cmdLine.trim() && !wmicUnavailable) {
    cmdLine = await execAsync('wmic', [
      'PROCESS',
      'WHERE',
      "name='LeagueClientUx.exe'",
      'GET',
      'commandline',
    ])
  }

  if (!cmdLine) return null

  const portMatch = cmdLine.match(/--app-port=(\d+)/)
  const tokenMatch = cmdLine.match(/--remoting-auth-token=([\w-]+)/)

  if (!portMatch || !tokenMatch) return null

  return {
    port: Number(portMatch[1]),
    token: tokenMatch[1],
    protocol: 'https',
    source: 'process',
  }
}

function parseLockfile(filePath) {
  try {
    if (!fs.existsSync(filePath)) return null
    const raw = fs.readFileSync(filePath, 'utf8').trim()
    const parts = raw.split(':')
    if (parts.length < 5) return null
    const port = Number(parts[2])
    const token = parts[3]
    const protocol = parts[4] || 'https'
    if (!port || !token) return null
    return { port, token, protocol, source: 'lockfile' }
  } catch {
    return null
  }
}

function findLolInstallDir() {
  const candidates = [
    'C:\\Riot Games\\League of Legends',
    'D:\\Riot Games\\League of Legends',
    'E:\\Riot Games\\League of Legends',
    'F:\\Riot Games\\League of Legends',
  ]

  try {
    const installsPath = path.join(
      process.env.PROGRAMDATA || 'C:\\ProgramData',
      'Riot Games',
      'RiotClientInstalls.json'
    )
    if (fs.existsSync(installsPath)) {
      const json = JSON.parse(fs.readFileSync(installsPath, 'utf8'))
      for (const val of Object.values(json)) {
        if (typeof val === 'string') {
          const riotRoot = path.dirname(path.dirname(val))
          candidates.unshift(path.join(riotRoot, 'League of Legends'))
        }
      }
    }

    const yamlPath = path.join(
      process.env.PROGRAMDATA || 'C:\\ProgramData',
      'Riot Games',
      'Metadata',
      'league_of_legends.live',
      'league_of_legends.live.product_settings.yaml'
    )
    if (fs.existsSync(yamlPath)) {
      const content = fs.readFileSync(yamlPath, 'utf8')
      const match = content.match(/product_install_full_path:\s*"?([^"\r\n]+)"?/)
      if (match && match[1]) {
        candidates.unshift(match[1].trim())
      }
    }
  } catch {
    // Ignore metadata read issues
  }

  for (const dir of candidates) {
    try {
      if (fs.existsSync(dir)) return dir
    } catch {
      // Ignore
    }
  }
  return null
}

function detectFromLockfile() {
  const candidates = [
    'C:\\Riot Games\\League of Legends\\lockfile',
    'D:\\Riot Games\\League of Legends\\lockfile',
    'E:\\Riot Games\\League of Legends\\lockfile',
    'F:\\Riot Games\\League of Legends\\lockfile',
  ]

  const detectedDir = findLolInstallDir()
  if (detectedDir) {
    candidates.unshift(path.join(detectedDir, 'lockfile'))
  }

  for (const filePath of candidates) {
    const creds = parseLockfile(filePath)
    if (creds) return creds
  }
  return null
}

async function discoverLcuCredentials() {
  const fromFile = detectFromLockfile()
  if (fromFile) {
    lockfileMissCount = 0
    return fromFile
  }
  lockfileMissCount += 1
  if (lockfileMissCount % 3 !== 1) {
    return null
  }
  return detectFromProcess()
}

function lcuRequest(creds, method, endpoint, body = null) {
  return new Promise((resolve, reject) => {
    const payload = body !== null ? JSON.stringify(body) : null
    const auth = Buffer.from(`riot:${creds.token}`).toString('base64')

    const req = https.request(
      {
        hostname: '127.0.0.1',
        port: creds.port,
        path: endpoint,
        method,
        agent: lcuHttpsAgent,
        timeout: 4500,
        headers: {
          Authorization: `Basic ${auth}`,
          Accept: 'application/json',
          ...(payload
            ? {
                'Content-Type': 'application/json',
                'Content-Length': Buffer.byteLength(payload),
              }
            : {}),
        },
      },
      (res) => {
        let raw = ''
        res.on('data', (chunk) => {
          raw += chunk
        })
        res.on('end', () => {
          let data = null
          if (raw) {
            try {
              data = JSON.parse(raw)
            } catch {
              data = raw
            }
          }
          resolve({ status: res.statusCode || 0, data })
        })
      }
    )

    req.on('timeout', () => {
      req.destroy(new Error('LCU request timeout'))
    })
    req.on('error', (err) => reject(err))

    if (payload) req.write(payload)
    req.end()
  })
}

function parseChampSelectSession(session) {
  if (!session || !Array.isArray(session.myTeam)) return null

  const localCellId = session.localPlayerCellId
  const localPlayer = session.myTeam.find((p) => p.cellId === localCellId) || null

  const actionChampByCellId = new Map()
  if (Array.isArray(session.actions)) {
    for (const group of session.actions) {
      if (!Array.isArray(group)) continue
      for (const action of group) {
        if (action.type === 'pick' && action.championId > 0) {
          actionChampByCellId.set(action.actorCellId, {
            championId: action.championId,
            completed: Boolean(action.completed),
          })
        }
      }
    }
  }

  const assignedPosition =
    localPlayer && localPlayer.assignedPosition
      ? POSITION_MAP[String(localPlayer.assignedPosition).toLowerCase()] || null
      : null

  const localAction = localPlayer ? actionChampByCellId.get(localPlayer.cellId) : null
  const localChampionId =
    (localPlayer && localPlayer.championId > 0 ? localPlayer.championId : 0) ||
    (localAction ? localAction.championId : 0) ||
    (localPlayer && localPlayer.championPickIntent > 0
      ? localPlayer.championPickIntent
      : 0)

  const mapMember = (member, isAlly) => {
    const action = actionChampByCellId.get(member.cellId)
    const championId =
      member.championId > 0
        ? member.championId
        : action
          ? action.championId
          : member.championPickIntent > 0
            ? member.championPickIntent
            : 0
    const role = member.assignedPosition
      ? POSITION_MAP[String(member.assignedPosition).toLowerCase()] || null
      : null
    return {
      cellId: member.cellId,
      summonerId: member.summonerId > 0 ? Number(member.summonerId) : null,
      puuid: typeof member.puuid === 'string' && member.puuid ? member.puuid : null,
      summonerName: member.gameName || member.summonerName || null,
      championId,
      role,
      locked: member.championId > 0 || Boolean(action && action.completed),
      isLocal: isAlly && member.cellId === localCellId,
    }
  }

  const allies = session.myTeam.map((m) => mapMember(m, true))
  const enemies = Array.isArray(session.theirTeam)
    ? session.theirTeam.map((m) => mapMember(m, false))
    : []

  const timerPhase = String(session.timer?.phase || '').toUpperCase()
  const totalPlayers = allies.length + enemies.length
  const allPlayersLocked =
    totalPlayers > 0 &&
    allies.every((p) => p.championId > 0 && p.locked) &&
    (enemies.length === 0 || enemies.every((p) => p.championId > 0 && p.locked))
  const allLockedIn =
    Boolean(localChampionId) &&
    (timerPhase === 'FINALIZATION' ||
      (allPlayersLocked && enemies.length >= allies.length))

  return {
    inChampSelect: true,
    inGame: false,
    phase: 'ChampSelect',
    timerPhase,
    allLockedIn,
    assignedPosition,
    localChampionId: localChampionId || null,
    allies,
    enemies: enemies.filter((e) => e.championId > 0),
    rawEnemies: enemies,
  }
}

/**
 * Parse /lol-gameflow/v1/session during Loading / InProgress so ALL 10 players are captured
 */
function parseGameflowSession(gameflow, localSummoner) {
  if (!gameflow || !gameflow.gameData) return null
  const phase = String(gameflow.phase || 'None')
  const isInGamePhase =
    phase === 'InProgress' ||
    phase === 'GameStart' ||
    phase === 'Loading' ||
    phase === 'Reconnect'

  if (!isInGamePhase) return null

  const teamOne = Array.isArray(gameflow.gameData.teamOne)
    ? gameflow.gameData.teamOne
    : []
  const teamTwo = Array.isArray(gameflow.gameData.teamTwo)
    ? gameflow.gameData.teamTwo
    : []

  if (teamOne.length === 0 && teamTwo.length === 0) return null

  const isLocal = (p) => {
    if (!localSummoner) return false
    if (localSummoner.puuid && p.puuid === localSummoner.puuid) return true
    if (localSummoner.summonerId && Number(p.summonerId) === Number(localSummoner.summonerId))
      return true
    return false
  }

  const localInTeamOne = teamOne.some(isLocal)
  const localInTeamTwo = teamTwo.some(isLocal)
  if (!localInTeamOne && !localInTeamTwo) {
    return null
  }
  const myTeamRaw = localInTeamTwo ? teamTwo : teamOne
  const enemyTeamRaw = localInTeamTwo ? teamOne : teamTwo

  const mapPlayer = (p, idx, isAlly) => {
    const posStr = String(p.selectedPosition || p.assignedPosition || '').toLowerCase()
    const role = POSITION_MAP[posStr] || DEFAULT_ROLES[idx % 5]
    const riotName =
      p.riotIdGameName
        ? `${p.riotIdGameName}${p.riotIdTagline ? '#' + p.riotIdTagline : ''}`
        : p.summonerName || p.gameName || null

    return {
      cellId: idx,
      summonerId: p.summonerId > 0 ? Number(p.summonerId) : null,
      puuid: typeof p.puuid === 'string' && p.puuid ? p.puuid : null,
      summonerName: riotName,
      championId: Number(p.championId) || 0,
      role,
      locked: true,
      isLocal: isAlly && isLocal(p),
    }
  }

  const allies = myTeamRaw.map((p, i) => mapPlayer(p, i, true))
  const enemies = enemyTeamRaw.map((p, i) => mapPlayer(p, i, false))
  const localObj = allies.find((a) => a.isLocal) || null

  return {
    inChampSelect: false,
    inGame: true,
    phase,
    timerPhase: 'FINALIZATION',
    allLockedIn: true,
    assignedPosition: localObj?.role || null,
    localChampionId: localObj?.championId || null,
    allies,
    enemies: enemies.filter((e) => e.championId > 0),
    rawEnemies: enemies,
  }
}

function formatTier(tier, division, lp) {
  if (!tier || tier === 'NONE' || tier === 'UNRANKED') return 'Sin clasificar'
  const tierNames = {
    IRON: 'Hierro',
    BRONZE: 'Bronce',
    SILVER: 'Plata',
    GOLD: 'Oro',
    PLATINUM: 'Platino',
    EMERALD: 'Esmeralda',
    DIAMOND: 'Diamante',
    MASTER: 'Master',
    GRANDMASTER: 'Grandmaster',
    CHALLENGER: 'Challenger',
  }
  const label = tierNames[String(tier).toUpperCase()] || tier
  const isApex = ['MASTER', 'GRANDMASTER', 'CHALLENGER'].includes(String(tier).toUpperCase())
  const divPart = !isApex && division && division !== 'NA' ? ` ${division}` : ''
  const lpPart = typeof lp === 'number' ? ` (${lp} LP)` : ''
  return `${label}${divPart}${lpPart}`
}

class LcuWatcher extends EventEmitter {
  constructor() {
    super()
    this.creds = null
    this.localSummoner = null
    this.latestSession = null
    this.status = {
      connected: false,
      inChampSelect: false,
      inGame: false,
      phase: 'None',
      summonerName: null,
      port: null,
      source: null,
    }
    this.lastStatusJson = ''
    this.lastChampSelectJson = ''
    this.autoAcceptEnabled = true
    this.lastAutoAcceptAt = 0
    this.timer = null
    this.stopped = false
    this.busy = false
    this.inFlightPoll = null
  }

  setAutoAccept(enabled) {
    this.autoAcceptEnabled = Boolean(enabled)
    console.log(
      `[HextechDraft][LCU] Auto-aceptar partida: ${this.autoAcceptEnabled ? 'ACTIVADO' : 'DESACTIVADO'}`
    )
    return this.autoAcceptEnabled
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

  getStatus() {
    return { ...this.status }
  }

  emitStatusIfChanged(nextStatus) {
    this.status = nextStatus
    const serialized = JSON.stringify(nextStatus)
    if (serialized !== this.lastStatusJson) {
      this.lastStatusJson = serialized
      this.emit('status', nextStatus)
    }
  }

  emitChampSelectIfChanged(snapshot) {
    this.latestSession = snapshot
    const publicSnapshot = {
      inChampSelect: snapshot.inChampSelect,
      inGame: Boolean(snapshot.inGame),
      phase: snapshot.phase || 'None',
      timerPhase: snapshot.timerPhase || undefined,
      allLockedIn: Boolean(snapshot.allLockedIn),
      assignedPosition: snapshot.assignedPosition,
      localChampionId: snapshot.localChampionId,
      allies: snapshot.allies || [],
      enemies: snapshot.enemies || [],
    }
    const serialized = JSON.stringify(publicSnapshot)
    if (serialized !== this.lastChampSelectJson) {
      this.lastChampSelectJson = serialized
      this.emit('champ-select', publicSnapshot)
    }
  }

  async tick() {
    if (this.stopped) return
    if (this.busy) {
      this.scheduleNext(1500)
      return
    }

    this.busy = true
    try {
      await this.pollOnce()
    } finally {
      this.busy = false
    }

    const fastQueuePoll =
      this.status.connected &&
      this.autoAcceptEnabled &&
      (this.status.phase === 'Matchmaking' || this.status.phase === 'ReadyCheck')
    const delay = !this.status.connected ? 5000 : fastQueuePoll ? 650 : 1200
    this.scheduleNext(delay)
  }

  scheduleNext(ms) {
    if (this.stopped) return
    if (this.timer) clearTimeout(this.timer)
    this.timer = setTimeout(() => this.tick(), ms)
  }

  pollOnce() {
    if (this.inFlightPoll) {
      return this.inFlightPoll
    }
    this.inFlightPoll = this._pollOnceImpl().finally(() => {
      this.inFlightPoll = null
    })
    return this.inFlightPoll
  }

  async _pollOnceImpl() {
    let creds = this.creds
    if (!creds) {
      const detected = await discoverLcuCredentials()
      if (this.stopped) return
      if (!detected) {
        this.localSummoner = null
        this.emitStatusIfChanged({
          connected: false,
          inChampSelect: false,
          inGame: false,
          phase: 'None',
          summonerName: null,
          port: null,
          source: null,
        })
        this.emitChampSelectIfChanged({
          inChampSelect: false,
          inGame: false,
          phase: 'None',
          assignedPosition: null,
          localChampionId: null,
          allies: [],
          enemies: [],
        })
        return
      }
      this.creds = detected
      creds = detected
    }

    try {
      if (!this.status.connected || !this.localSummoner) {
        const sumRes = await lcuRequest(
          creds,
          'GET',
          '/lol-summoner/v1/current-summoner'
        )
        if (sumRes.status >= 200 && sumRes.status < 300 && sumRes.data) {
          this.localSummoner = sumRes.data
        } else if (sumRes.status === 0) {
          throw new Error('LCU unreachable')
        }
      }

      const summonerName =
        this.localSummoner?.gameName ||
        this.localSummoner?.displayName ||
        this.localSummoner?.internalName ||
        null

      const [csRes, gfRes] = await Promise.all([
        lcuRequest(creds, 'GET', '/lol-champ-select/v1/session'),
        lcuRequest(creds, 'GET', '/lol-gameflow/v1/session'),
      ])

      const gfPhase =
        gfRes.status >= 200 && gfRes.status < 300 && gfRes.data?.phase
          ? String(gfRes.data.phase)
          : 'None'

      // Auto-Accept Matchmaking ReadyCheck when enabled
      if (this.autoAcceptEnabled && gfPhase === 'ReadyCheck') {
        const now = Date.now()
        if (now - this.lastAutoAcceptAt > 3000) {
          try {
            const rcRes = await lcuRequest(
              creds,
              'GET',
              '/lol-matchmaking/v1/ready-check'
            )
            const rcState = rcRes.data?.state
            const playerResponse = rcRes.data?.playerResponse
            if (
              rcRes.status >= 200 &&
              rcRes.status < 300 &&
              rcState === 'InProgress' &&
              playerResponse === 'None'
            ) {
              this.lastAutoAcceptAt = now
              const acceptRes = await lcuRequest(
                creds,
                'POST',
                '/lol-matchmaking/v1/ready-check/accept'
              )
              if (acceptRes.status >= 200 && acceptRes.status < 300) {
                console.log(
                  '[HextechDraft][LCU] Partida aceptada automáticamente (ReadyCheck).'
                )
                this.emit('match-accepted', { acceptedAt: now })
              }
            }
          } catch {
            // Ignore transient ready-check errors
          }
        }
      }

      // Priority 1: Active Champ Select
      if (csRes.status >= 200 && csRes.status < 300 && csRes.data) {
        const parsed = parseChampSelectSession(csRes.data)
        if (parsed) {
          this.emitStatusIfChanged({
            connected: true,
            inChampSelect: true,
            inGame: false,
            phase: 'ChampSelect',
            summonerName,
            port: creds.port,
            source: creds.source,
          })
          this.emitChampSelectIfChanged(parsed)
          return
        }
      }

      // Priority 2: Loading / In-Game session via gameflow
      if (gfRes.status >= 200 && gfRes.status < 300 && gfRes.data) {
        const parsedGf = parseGameflowSession(gfRes.data, this.localSummoner)
        if (parsedGf) {
          this.emitStatusIfChanged({
            connected: true,
            inChampSelect: false,
            inGame: true,
            phase: parsedGf.phase,
            summonerName,
            port: creds.port,
            source: creds.source,
          })
          this.emitChampSelectIfChanged(parsedGf)
          return
        }
      }

      // Connected to client, idle / lobby
      if (csRes.status === 404 || (gfRes.status >= 200 && gfRes.status < 300)) {
        this.emitStatusIfChanged({
          connected: true,
          inChampSelect: false,
          inGame: false,
          phase: gfPhase,
          summonerName,
          port: creds.port,
          source: creds.source,
        })
        this.emitChampSelectIfChanged({
          inChampSelect: false,
          inGame: false,
          phase: gfPhase,
          assignedPosition: null,
          localChampionId: null,
          allies: [],
          enemies: [],
        })
      } else {
        throw new Error(`Unexpected LCU status cs=${csRes.status} gf=${gfRes.status}`)
      }
    } catch {
      this.creds = null
      this.localSummoner = null
      this.emitStatusIfChanged({
        connected: false,
        inChampSelect: false,
        inGame: false,
        phase: 'None',
        summonerName: null,
        port: null,
        source: null,
      })
      this.emitChampSelectIfChanged({
        inChampSelect: false,
        inGame: false,
        phase: 'None',
        assignedPosition: null,
        localChampionId: null,
        allies: [],
        enemies: [],
      })
    }
  }

  async getSummonerById(summonerId) {
    const creds = this.creds
    if (!creds || !summonerId) return null
    try {
      const res = await lcuRequest(
        creds,
        'GET',
        `/lol-summoner/v1/summoners/${summonerId}`
      )
      if (res.status >= 200 && res.status < 300 && res.data) {
        return res.data
      }
    } catch {
      // Ignore
    }
    return null
  }

  /**
   * 100% Automatic Scouting via local LCU API (NO Riot API Key required!)
   * Reads /lol-ranked/v1/ranked-stats/{puuid} and /lol-match-history/v1/products/lol/{puuid}/matches
   */
  async scoutViaLcu() {
    if (!this.creds) {
      await this.pollOnce()
    }
    const creds = this.creds
    if (!creds) {
      return {
        ok: false,
        isDemo: true,
        source: 'demo',
        message: 'Cliente de LoL no detectado. Ábrelo para activar el scouting automático por LCU.',
        players: [],
      }
    }

    // Pull freshest active lobby (Champ Select or Loading/In-Game)
    let session = this.latestSession
    if (!session || (!session.inChampSelect && !session.inGame)) {
      await this.pollOnce()
      session = this.latestSession
    }

    if (!session || (!session.inChampSelect && !session.inGame)) {
      return {
        ok: false,
        isDemo: true,
        source: 'demo',
        message: 'Conectado al cliente de LoL. Entra en Selección de Campeones o partida para analizar a los jugadores automáticamente vía LCU.',
        players: [],
      }
    }

    const allyMembers = Array.isArray(session.allies) ? session.allies : []
    const enemyMembers = Array.isArray(session.rawEnemies)
      ? session.rawEnemies
      : Array.isArray(session.enemies)
        ? session.enemies
        : []

    const combined = [
      ...allyMembers.map((m, idx) => ({ ...m, side: 'ally', idx })),
      ...enemyMembers.map((m, idx) => ({ ...m, side: 'enemy', idx })),
    ]

    const scoutOne = async (member) => {
      const role = member.role || DEFAULT_ROLES[member.idx % 5]
      let puuid = member.puuid || null
      let summonerId = member.summonerId || null
      let summonerName =
        member.summonerName ||
        (member.isLocal && this.localSummoner?.gameName
          ? `${this.localSummoner.gameName}${this.localSummoner.tagLine ? '#' + this.localSummoner.tagLine : ''}`
          : member.side === 'ally'
            ? `Aliado ${member.idx + 1}`
            : `Rival ${member.idx + 1}`)

      if ((!puuid || !member.summonerName) && summonerId) {
        const sumData = await this.getSummonerById(summonerId)
        if (sumData) {
          puuid = puuid || sumData.puuid || null
          if (sumData.gameName) {
            summonerName = `${sumData.gameName}${sumData.tagLine ? '#' + sumData.tagLine : ''}`
          } else if (sumData.displayName) {
            summonerName = sumData.displayName
          }
        }
      }

      if (!puuid) {
        return {
          side: member.side,
          summonerName,
          role,
          championId: null,
          championKey: member.championId || 0,
          rank: 'Oculto en Champ Select',
          winRate: 50,
          gamesPlayed: 0,
          kda: '-',
          streak: 0,
          masteryPoints: 0,
          badges: [],
        }
      }

      // Parallel local LCU calls: Ranked Stats + Recent Match History + Mastery (optional)
      const [rankedRes, historyRes, masteryRes] = await Promise.all([
        lcuRequest(creds, 'GET', `/lol-ranked/v1/ranked-stats/${encodeURIComponent(puuid)}`).catch(() => ({ status: 0, data: null })),
        lcuRequest(
          creds,
          'GET',
          `/lol-match-history/v1/products/lol/${encodeURIComponent(puuid)}/matches?begIndex=0&endIndex=10`
        ).catch(() => ({ status: 0, data: null })),
        summonerId && member.championId > 0
          ? lcuRequest(
              creds,
              'GET',
              `/lol-collections/v1/inventories/${summonerId}/champion-mastery`
            ).catch(() => ({ status: 0, data: null }))
          : Promise.resolve({ status: 0, data: null }),
      ])

      // 1. Parse Ranked Stats
      let rank = 'Sin clasificar'
      let winRate = 50
      let gamesPlayed = 0

      if (rankedRes.status >= 200 && rankedRes.status < 300 && rankedRes.data) {
        const qMap = rankedRes.data.queueMap || {}
        const solo =
          qMap.RANKED_SOLO_5x5 ||
          qMap.RANKED_FLEX_SR ||
          rankedRes.data.highestRankedEntry
        if (solo && solo.tier && solo.tier !== 'NONE') {
          rank = formatTier(solo.tier, solo.division, solo.leaguePoints)
          const wins = Number(solo.wins) || 0
          const losses = Number(solo.losses) || 0
          gamesPlayed = wins + losses
          if (gamesPlayed > 0) {
            winRate = Math.round((wins / gamesPlayed) * 100)
          }
        }
      }

      // 2. Parse Mastery Points for current champion (OTP signal)
      let masteryPoints = 0
      if (masteryRes.status >= 200 && masteryRes.status < 300 && Array.isArray(masteryRes.data)) {
        const entry = masteryRes.data.find(
          (m) => Number(m.championId) === Number(member.championId)
        )
        if (entry) masteryPoints = Number(entry.championPoints) || 0
      }

      // 3. Parse Recent Match History for Win/Loss Streak, Recent WR, KDA, OTP & Autofill
      let streak = 0
      let recentWins = 0
      let recentTotal = 0
      let recentChampGames = 0
      let kills = 0
      let deaths = 0
      let assists = 0
      const laneCounts = {}

      const gamesList = historyRes.data?.games?.games
      if (historyRes.status >= 200 && historyRes.status < 300 && Array.isArray(gamesList)) {
        let streakBroken = false
        let firstOutcome = null

        for (const g of gamesList.slice(0, 10)) {
          const p = Array.isArray(g.participants) ? g.participants[0] : null
          if (!p || !p.stats) continue

          recentTotal += 1
          const won = Boolean(p.stats.win)
          if (won) recentWins += 1

          kills += Number(p.stats.kills) || 0
          deaths += Number(p.stats.deaths) || 0
          assists += Number(p.stats.assists) || 0

          if (member.championId > 0 && Number(p.championId) === Number(member.championId)) {
            recentChampGames += 1
          }

          const laneRaw = String(p.timeline?.lane || '').toUpperCase()
          const mappedLane = MATCH_LANE_MAP[laneRaw]
          if (mappedLane) {
            laneCounts[mappedLane] = (laneCounts[mappedLane] || 0) + 1
          }

          if (!streakBroken) {
            if (firstOutcome === null) {
              firstOutcome = won
              streak = won ? 1 : -1
            } else if (won === firstOutcome) {
              streak += won ? 1 : -1
            } else {
              streakBroken = true
            }
          }
        }
      }

      const recentWinRate =
        recentTotal > 0 ? Math.round((recentWins / recentTotal) * 100) : winRate
      if (gamesPlayed === 0 && recentTotal > 0) {
        winRate = recentWinRate
        gamesPlayed = recentTotal
      }

      const kda =
        recentTotal > 0
          ? `${(kills / recentTotal).toFixed(1)}/${(deaths / recentTotal).toFixed(1)}/${(assists / recentTotal).toFixed(1)} (${((kills + assists) / Math.max(1, deaths)).toFixed(2)})`
          : '-'

      // Compute smart scouting badges
      const badges = []
      if (
        masteryPoints >= 100000 ||
        (recentTotal >= 4 && recentChampGames / recentTotal >= 0.55)
      ) {
        badges.push({ type: 'otp', label: 'OTP' })
      }
      if (streak >= 3) {
        badges.push({ type: 'winstreak', label: `Racha +${streak}V` })
      } else if (streak <= -3) {
        badges.push({ type: 'tilted', label: `Tilted (${streak}D)` })
      }
      if (recentTotal >= 5 && recentWinRate >= 60) {
        badges.push({ type: 'high_wr', label: `${recentWinRate}% WR reciente` })
      } else if (gamesPlayed >= 15 && winRate >= 57) {
        badges.push({ type: 'high_wr', label: `${winRate}% WR` })
      }

      const topLane = Object.entries(laneCounts).sort((a, b) => b[1] - a[1])[0]
      if (
        topLane &&
        recentTotal >= 5 &&
        topLane[0] !== role &&
        (laneCounts[role] || 0) === 0
      ) {
        badges.push({ type: 'autofill', label: 'Posible Autofill' })
      }

      return {
        side: member.side,
        summonerName,
        role,
        championId: null,
        championKey: member.championId || 0,
        rank,
        winRate,
        recentWinRate,
        gamesPlayed,
        kda,
        streak,
        masteryPoints,
        badges,
      }
    }

    const reports = []
    const BATCH_SIZE = 3
    for (let i = 0; i < combined.length; i += BATCH_SIZE) {
      const batch = combined.slice(i, i + BATCH_SIZE)
      const batchReports = await Promise.all(batch.map(scoutOne))
      reports.push(...batchReports)
    }

    return {
      ok: true,
      isDemo: false,
      source: 'lcu',
      message: `Scouting automático vía LCU completado (${reports.length} jugadores · fase ${session.phase || 'en vivo'}).`,
      players: reports,
    }
  }

  /**
   * Import an Item Set via LCU API (/lol-item-sets/v1/item-sets/{summonerId}/sets)
   * with automatic fallback to writing the official Recommended JSON inside LoL's Config folder.
   */
  async importItemSet(payload) {
    const { title, championKey, championName, blocks } = payload || {}
    if (!title || !Array.isArray(blocks) || blocks.length === 0) {
      return {
        ok: false,
        code: 'INVALID_PAYLOAD',
        message: 'Datos de build incompletos.',
      }
    }

    const itemSetObj = {
      uid: 'hextechdraft-active-set',
      title,
      type: 'custom',
      map: 'any',
      mode: 'any',
      associatedMaps: [11, 12],
      associatedChampions: championKey > 0 ? [championKey] : [],
      sortrank: 0,
      blocks: blocks.map((b) => ({
        type: b.type,
        items: b.items,
      })),
    }

    if (!this.creds) {
      await this.pollOnce()
    }
    const creds = this.creds

    if (creds) {
      try {
        const sumRes = await lcuRequest(
          creds,
          'GET',
          '/lol-summoner/v1/current-summoner'
        )
        const summonerId = sumRes.data?.summonerId
        if (summonerId) {
          const getSetsRes = await lcuRequest(
            creds,
            'GET',
            `/lol-item-sets/v1/item-sets/${summonerId}/sets`
          )
          const existingSets = Array.isArray(getSetsRes.data?.itemSets)
            ? getSetsRes.data.itemSets
            : []
          const filtered = existingSets.filter(
            (s) =>
              s.uid !== itemSetObj.uid &&
              !(typeof s.title === 'string' && s.title.startsWith('HextechDraft:'))
          )
          const updatedPayload = {
            ...(getSetsRes.data || {}),
            itemSets: [itemSetObj, ...filtered],
            timestamp: Date.now(),
          }

          const putRes = await lcuRequest(
            creds,
            'PUT',
            `/lol-item-sets/v1/item-sets/${summonerId}/sets`,
            updatedPayload
          )

          if (putRes.status >= 200 && putRes.status < 300) {
            return {
              ok: true,
              code: 'LCU_IMPORTED',
              message: `Set de objetos "${title}" importado directamente en tu cliente de LoL.`,
            }
          }
        }
      } catch {
        // Fall through to local Config folder fallback
      }
    }

    const installDir = findLolInstallDir()
    if (installDir) {
      try {
        const recDir = path.join(installDir, 'Config', 'Global', 'Recommended')
        fs.mkdirSync(recDir, { recursive: true })
        const safeName = String(championName || 'Champion').replace(/[^a-zA-Z0-9_-]/g, '')
        const filePath = path.join(recDir, `HextechDraft_${safeName}.json`)
        fs.writeFileSync(filePath, JSON.stringify(itemSetObj, null, 2), 'utf8')
        return {
          ok: true,
          code: 'FILE_SAVED',
          filePath,
          message: `Set guardado en la carpeta de objetos de LoL (${filePath}). Aparecerá en la tienda dentro de partida.`,
        }
      } catch {
        // Fall through
      }
    }

    return {
      ok: false,
      code: 'NOT_CONNECTED',
      message:
        'Cliente de LoL no detectado. Se copiará el JSON del Set de Objetos al portapapeles como respaldo.',
    }
  }

  /**
   * Create or replace an active rune page via /lol-perks/v1/pages
   */
  async importRunePage(payload) {
    if (!this.creds) {
      await this.pollOnce()
    }
    const creds = this.creds
    if (!creds) {
      return {
        ok: false,
        code: 'NOT_CONNECTED',
        message: 'Cliente de League of Legends no detectado. Ábrelo para importar runas reales.',
      }
    }

    const { name, primaryStyleId, subStyleId, selectedPerkIds } = payload || {}
    if (
      !name ||
      !primaryStyleId ||
      !subStyleId ||
      !Array.isArray(selectedPerkIds) ||
      selectedPerkIds.length !== 9
    ) {
      return {
        ok: false,
        code: 'INVALID_PAYLOAD',
        message: 'Datos de página de runas incompletos.',
      }
    }

    try {
      const [pagesRes, invRes] = await Promise.all([
        lcuRequest(creds, 'GET', '/lol-perks/v1/pages'),
        lcuRequest(creds, 'GET', '/lol-perks/v1/inventory'),
      ])

      if (pagesRes.status < 200 || pagesRes.status >= 300 || !Array.isArray(pagesRes.data)) {
        return {
          ok: false,
          code: 'FETCH_PAGES_FAILED',
          message: `No se pudieron leer las páginas de runas del cliente (HTTP ${pagesRes.status}).`,
        }
      }

      const pages = pagesRes.data
      const editablePages = pages.filter((p) => p.isEditable && p.isDeletable)
      const ownedCount =
        invRes.status >= 200 && invRes.status < 300 && invRes.data?.ownedPageCount
          ? Number(invRes.data.ownedPageCount)
          : Math.max(editablePages.length, 2)

      let pageToDelete = editablePages.find(
        (p) => typeof p.name === 'string' && p.name.startsWith('HextechDraft:')
      )

      if (!pageToDelete && editablePages.length >= ownedCount) {
        pageToDelete =
          editablePages.find((p) => p.current) ||
          editablePages[editablePages.length - 1]
      }

      let backupPage = null
      if (pageToDelete) {
        backupPage = {
          name: pageToDelete.name,
          primaryStyleId: pageToDelete.primaryStyleId,
          subStyleId: pageToDelete.subStyleId,
          selectedPerkIds: pageToDelete.selectedPerkIds,
          current: Boolean(pageToDelete.current),
        }
        const deleteRes = await lcuRequest(
          creds,
          'DELETE',
          `/lol-perks/v1/pages/${pageToDelete.id}`
        )
        if (deleteRes.status < 200 || deleteRes.status >= 300) {
          return {
            ok: false,
            code: 'DELETE_FAILED',
            message: `No se pudo reemplazar la página de runas existente (HTTP ${deleteRes.status}).`,
          }
        }
      }

      const createRes = await lcuRequest(creds, 'POST', '/lol-perks/v1/pages', {
        name,
        primaryStyleId,
        subStyleId,
        selectedPerkIds,
        current: true,
      })

      if (createRes.status >= 200 && createRes.status < 300) {
        return {
          ok: true,
          code: 'IMPORTED',
          pageName: name,
          message: `Página "${name}" importada y activada en tu cliente de League of Legends.`,
        }
      }

      if (backupPage) {
        try {
          await lcuRequest(creds, 'POST', '/lol-perks/v1/pages', backupPage)
        } catch {
          // Best-effort restore
        }
      }

      const errMsg =
        (createRes.data && createRes.data.message) ||
        `El cliente rechazó la página (HTTP ${createRes.status}).`
      return {
        ok: false,
        code: 'CREATE_FAILED',
        message: `Error al importar runas: ${errMsg}`,
      }
    } catch (err) {
      return {
        ok: false,
        code: 'REQUEST_ERROR',
        message: `Error de conexión con la LCU API: ${err instanceof Error ? err.message : String(err)}`,
      }
    }
  }
}

module.exports = {
  LcuWatcher,
  discoverLcuCredentials,
}
