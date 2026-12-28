const { app, BrowserWindow, ipcMain, screen, shell } = require('electron')
const { autoUpdater } = require('electron-updater')
const path = require('node:path')
const { LcuWatcher } = require('./lcu.cjs')
const { LiveClientWatcher } = require('./liveClient.cjs')
const { MetaService } = require('./metaService.cjs')
const { WindowsHotkeyPoller } = require('./hotkeyHook.cjs')
const { scoutLiveLobby } = require('./riotApi.cjs')

const DEFAULT_OVERLAY_SHORTCUT = 'F8'
const VALID_OVERLAY_SHORTCUTS = new Set(['F8', 'Insert', 'F9', 'Ctrl+Shift+H'])
const BASE_OVERLAY_WIDTH = 336
const BASE_OVERLAY_HEIGHT = 480
const MIN_OVERLAY_SCALE = 70
const MAX_OVERLAY_SCALE = 115
const DEFAULT_OVERLAY_SCALE = 90

let mainWindow = null
let overlayWindow = null
let lcuWatcher = null
let liveClientWatcher = null
let metaService = null
let hotkeyPoller = null
let lastHotkeyToggleAt = 0
let savedNormalBounds = { width: 1440, height: 920 }
let latestOverlayData = null
let overlayVisible = false
let autoToggleOverlayInGame = true
let wasLiveGameActive = false
let wasLcuInGame = false
let activeOverlayShortcut = DEFAULT_OVERLAY_SHORTCUT
let activeOverlayScale = DEFAULT_OVERLAY_SCALE
let shortcutRegistered = false
let updaterState = {
  status: 'idle',
  currentVersion: app.getVersion(),
  latestVersion: null,
  percent: 0,
  message: null,
}

function setUpdaterState(patch) {
  updaterState = {
    ...updaterState,
    ...patch,
    currentVersion: app.getVersion(),
  }
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('updater:status', updaterState)
  }
}

function setupAutoUpdater() {
  autoUpdater.autoDownload = true
  autoUpdater.autoInstallOnAppQuit = true
  autoUpdater.allowPrerelease = false

  autoUpdater.on('checking-for-update', () => {
    setUpdaterState({
      status: 'checking',
      message: 'Comprobando actualizaciones...',
    })
  })

  autoUpdater.on('update-available', (info) => {
    setUpdaterState({
      status: 'available',
      latestVersion: info?.version || null,
      percent: 0,
      message: `Nueva versión v${info?.version || ''} disponible — Descargando...`,
    })
  })

  autoUpdater.on('update-not-available', () => {
    setUpdaterState({
      status: 'up-to-date',
      latestVersion: app.getVersion(),
      percent: 0,
      message: 'Ya tienes la última versión instalada.',
    })
  })

  autoUpdater.on('download-progress', (progress) => {
    const pct = Math.max(0, Math.min(100, Math.round(progress?.percent || 0)))
    setUpdaterState({
      status: 'downloading',
      percent: pct,
      message: `Descargando actualización v${updaterState.latestVersion || ''} (${pct}%)...`,
    })
  })

  autoUpdater.on('update-downloaded', (info) => {
    setUpdaterState({
      status: 'downloaded',
      latestVersion: info?.version || updaterState.latestVersion,
      percent: 100,
      message: `Actualización v${info?.version || updaterState.latestVersion || ''} lista para instalar.`,
    })
  })

  autoUpdater.on('error', (err) => {
    setUpdaterState({
      status: 'error',
      message: err?.message ? `Error al comprobar actualizaciones: ${err.message}` : 'No se pudo comprobar actualizaciones.',
    })
  })

  ipcMain.handle('updater:get-state', () => ({ ...updaterState }))

  ipcMain.handle('updater:check', async () => {
    if (!app.isPackaged) {
      setUpdaterState({
        status: 'up-to-date',
        latestVersion: app.getVersion(),
        message: 'Modo desarrollo local: las actualizaciones automáticas se activan en la app instalada (.exe).',
      })
      return { ...updaterState }
    }
    try {
      await autoUpdater.checkForUpdates()
    } catch (err) {
      setUpdaterState({
        status: 'error',
        message: err instanceof Error ? err.message : 'Error buscando actualizaciones.',
      })
    }
    return { ...updaterState }
  })

  ipcMain.handle('updater:install', () => {
    if (overlayWindow && !overlayWindow.isDestroyed()) {
      overlayWindow.destroy()
      overlayWindow = null
    }
    if (hotkeyPoller) hotkeyPoller.stop()
    if (lcuWatcher) lcuWatcher.stop()
    if (liveClientWatcher) liveClientWatcher.stop()
    autoUpdater.quitAndInstall(false, true)
    return true
  })

  // Automatically check in the background in production packaged builds
  if (app.isPackaged) {
    setTimeout(() => {
      autoUpdater.checkForUpdates().catch(() => {
        // Silent background check failure if offline
      })
    }, 5000)
  }
}

function getDevUrl() {
  if (app.isPackaged) return null
  const devUrlArg = process.argv.find((a) => a.startsWith('--dev-url='))
  const raw =
    (devUrlArg ? devUrlArg.slice('--dev-url='.length) : null) ||
    process.env.VITE_DEV_SERVER_URL ||
    null
  if (!raw) return null
  try {
    const parsed = new URL(raw)
    if (
      parsed.protocol === 'http:' &&
      (parsed.hostname === '127.0.0.1' || parsed.hostname === 'localhost')
    ) {
      return parsed.toString()
    }
  } catch {
    return null
  }
  return null
}

function isAllowedAppNavigation(targetUrl) {
  try {
    const parsed = new URL(targetUrl)
    if (parsed.protocol === 'file:') return true
    const devUrl = getDevUrl()
    if (devUrl && parsed.origin === new URL(devUrl).origin) {
      return true
    }
  } catch {
    return false
  }
  return false
}

function clampOverlayScale(scale) {
  const num = Number(scale)
  if (!Number.isFinite(num)) return DEFAULT_OVERLAY_SCALE
  return Math.max(MIN_OVERLAY_SCALE, Math.min(MAX_OVERLAY_SCALE, Math.round(num)))
}

function getOverlayBoundsForScale(scalePct) {
  const factor = clampOverlayScale(scalePct) / 100
  const primaryDisplay = screen.getPrimaryDisplay()
  const { x, y, width, height } = primaryDisplay.workArea
  const overlayWidth = Math.round(BASE_OVERLAY_WIDTH * factor)
  const overlayHeight = Math.round(BASE_OVERLAY_HEIGHT * factor)
  // Place comfortably below LoL's top-right scoreboard / KDA / FPS bar (~115px)
  const targetY = y + 115
  const clampedY = Math.min(targetY, Math.max(y + 16, y + height - overlayHeight - 16))
  return {
    x: Math.max(x + 12, x + width - overlayWidth - 16),
    y: clampedY,
    width: overlayWidth,
    height: overlayHeight,
    factor,
  }
}

function applyOverlayScale(win, scalePct) {
  const safeScale = clampOverlayScale(scalePct)
  activeOverlayScale = safeScale
  if (!win || win.isDestroyed()) return
  const { x, y, width, height, factor } = getOverlayBoundsForScale(safeScale)
  win.setBounds({ x, y, width, height }, false)
  if (win.webContents && !win.webContents.isDestroyed()) {
    win.webContents.setZoomFactor(factor)
  }
}

function getOverlayStatePayload() {
  return {
    visible: overlayVisible,
    shortcutRegistered,
    shortcut: activeOverlayShortcut,
    scale: activeOverlayScale,
  }
}

function notifyOverlayState() {
  const payload = getOverlayStatePayload()
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('overlay:state', payload)
  }
  if (overlayWindow && !overlayWindow.isDestroyed()) {
    overlayWindow.webContents.send('overlay:state', payload)
  }
}

function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 420,
    minHeight: 620,
    title: 'HextechDraft — Asistente de Selección de Campeones LoL',
    icon: path.join(__dirname, '..', 'build', 'icon.ico'),
    backgroundColor: '#090d16',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  })

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://') || url.startsWith('http://')) {
      shell.openExternal(url).catch(() => {})
    }
    return { action: 'deny' }
  })

  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (!isAllowedAppNavigation(url)) {
      event.preventDefault()
    }
  })

  const devUrl = getDevUrl()
  if (devUrl) {
    mainWindow.loadURL(devUrl)
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'))
  }

  mainWindow.on('closed', () => {
    mainWindow = null
    if (overlayWindow && !overlayWindow.isDestroyed()) {
      overlayWindow.destroy()
      overlayWindow = null
    }
  })
}

function createOverlayWindow() {
  if (overlayWindow && !overlayWindow.isDestroyed()) return overlayWindow

  const { x, y, width, height, factor } = getOverlayBoundsForScale(activeOverlayScale)

  overlayWindow = new BrowserWindow({
    width,
    height,
    x,
    y,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    alwaysOnTop: true,
    focusable: false,
    skipTaskbar: true,
    resizable: false,
    movable: false,
    hasShadow: false,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  })

  // Keep overlay above borderless fullscreen League of Legends and fully click-through
  overlayWindow.setAlwaysOnTop(true, 'screen-saver', 1)
  overlayWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true })
  overlayWindow.setIgnoreMouseEvents(true, { forward: true })
  overlayWindow.webContents.setZoomFactor(factor)
  overlayWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  overlayWindow.webContents.on('will-navigate', (event, url) => {
    if (!isAllowedAppNavigation(url)) {
      event.preventDefault()
    }
  })

  const devUrl = getDevUrl()
  if (devUrl) {
    const sep = devUrl.includes('?') ? '&' : '?'
    overlayWindow.loadURL(`${devUrl}${sep}overlay=1`)
  } else {
    overlayWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'), {
      query: { overlay: '1' },
    })
  }

  overlayWindow.webContents.on('did-finish-load', () => {
    if (overlayWindow && !overlayWindow.isDestroyed()) {
      overlayWindow.webContents.setZoomFactor(activeOverlayScale / 100)
      if (latestOverlayData) {
        overlayWindow.webContents.send('overlay:data', latestOverlayData)
      }
    }
  })

  overlayWindow.on('closed', () => {
    overlayWindow = null
    overlayVisible = false
    notifyOverlayState()
  })

  return overlayWindow
}

function toggleOverlayWindow(forceVisible) {
  const win = createOverlayWindow()
  if (!win || win.isDestroyed()) return getOverlayStatePayload()

  const nextVisible =
    typeof forceVisible === 'boolean' ? forceVisible : !overlayVisible

  if (nextVisible) {
    win.setAlwaysOnTop(true, 'screen-saver', 1)
    win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true })
    win.setIgnoreMouseEvents(true, { forward: true })
    if (latestOverlayData) {
      win.webContents.send('overlay:data', latestOverlayData)
    }
    // showInactive() displays overlay on top of League of Legends without stealing focus
    win.showInactive()
    win.moveTop()
    overlayVisible = true
    console.log('[HextechDraft][Overlay] Overlay ACTIVADO (setAlwaysOnTop screen-saver,1 + showInactive)')
  } else {
    win.hide()
    overlayVisible = false
    console.log('[HextechDraft][Overlay] Overlay OCULTADO')
  }

  notifyOverlayState()
  return getOverlayStatePayload()
}

function handleOverlayHotkeyTrigger(pressedKey = activeOverlayShortcut) {
  const now = Date.now()
  if (now - lastHotkeyToggleAt < 200) return
  lastHotkeyToggleAt = now
  console.log(
    `[HextechDraft][Overlay] Toggle disparado por tecla ${pressedKey} -> estado siguiente: ${!overlayVisible ? 'VISIBLE' : 'OCULTO'}`
  )
  toggleOverlayWindow()
}

function registerOverlayShortcut(shortcutLabel = DEFAULT_OVERLAY_SHORTCUT) {
  const safeLabel = VALID_OVERLAY_SHORTCUTS.has(shortcutLabel)
    ? shortcutLabel
    : DEFAULT_OVERLAY_SHORTCUT

  activeOverlayShortcut = safeLabel

  if (hotkeyPoller) {
    hotkeyPoller.setShortcut(safeLabel)
  }

  shortcutRegistered = Boolean(hotkeyPoller && hotkeyPoller.running)
  notifyOverlayState()
  return getOverlayStatePayload()
}

function setupOverlayShortcut() {
  if (process.platform === 'win32') {
    hotkeyPoller = new WindowsHotkeyPoller()
    hotkeyPoller.on('pressed', (pressedKey) => {
      handleOverlayHotkeyTrigger(pressedKey)
    })
    hotkeyPoller.start(DEFAULT_OVERLAY_SHORTCUT)
  }
  registerOverlayShortcut(DEFAULT_OVERLAY_SHORTCUT)
}

function setupMetaService() {
  metaService = new MetaService(app.getPath('userData'))

  ipcMain.handle('meta:get-tierlist', async (_event, patchVersion) => {
    try {
      return await metaService.getTierList(patchVersion)
    } catch {
      return null
    }
  })

  ipcMain.handle('meta:get-champion', async (_event, params) => {
    try {
      const { championKey, role, patchVersion } = params || {}
      const numKey = Number(championKey)
      if (!Number.isInteger(numKey) || numKey <= 0 || typeof role !== 'string' || !role) {
        return null
      }
      return await metaService.getChampionMeta(numKey, role, patchVersion)
    } catch {
      return null
    }
  })
}

function setupWindowIpc() {
  ipcMain.handle('window:get-state', () => {
    if (!mainWindow || mainWindow.isDestroyed()) {
      return { alwaysOnTop: false, width: 1440 }
    }
    const bounds = mainWindow.getBounds()
    return {
      alwaysOnTop: mainWindow.isAlwaysOnTop(),
      width: bounds.width,
    }
  })

  ipcMain.handle('window:set-always-on-top', (_event, enabled) => {
    if (!mainWindow || mainWindow.isDestroyed()) return false
    const next = Boolean(enabled)
    mainWindow.setAlwaysOnTop(next, next ? 'floating' : 'normal')
    return mainWindow.isAlwaysOnTop()
  })

  ipcMain.handle('window:set-compact-mode', (_event, enabled) => {
    if (!mainWindow || mainWindow.isDestroyed()) return false
    const compact = Boolean(enabled)
    if (mainWindow.isMaximized()) {
      mainWindow.unmaximize()
    }
    const bounds = mainWindow.getBounds()
    if (compact) {
      if (bounds.width > 560) {
        savedNormalBounds = { width: bounds.width, height: bounds.height }
      }
      mainWindow.setSize(460, Math.max(bounds.height, 840), true)
    } else {
      mainWindow.setSize(
        Math.max(savedNormalBounds.width, 1280),
        Math.max(savedNormalBounds.height, 860),
        true
      )
    }
    return compact
  })

  ipcMain.handle('overlay:get-state', () => getOverlayStatePayload())

  ipcMain.handle('overlay:toggle', (_event, forceVisible) =>
    toggleOverlayWindow(forceVisible)
  )

  ipcMain.handle('overlay:set-shortcut', (_event, shortcut) =>
    registerOverlayShortcut(shortcut)
  )

  ipcMain.handle('overlay:set-scale', (_event, scale) => {
    const win = createOverlayWindow()
    applyOverlayScale(win, scale)
    notifyOverlayState()
    return getOverlayStatePayload()
  })

  ipcMain.handle('overlay:set-auto-toggle', (_event, enabled) => {
    autoToggleOverlayInGame = Boolean(enabled)
    console.log(
      `[HextechDraft][Overlay] Auto-abrir/cerrar en partida: ${autoToggleOverlayInGame ? 'ACTIVADO' : 'DESACTIVADO'}`
    )
    return autoToggleOverlayInGame
  })

  ipcMain.on('overlay:sync-data', (_event, data) => {
    latestOverlayData = data
    if (overlayWindow && !overlayWindow.isDestroyed()) {
      overlayWindow.webContents.send('overlay:data', data)
    }
  })

  ipcMain.handle('overlay:get-data', () => latestOverlayData)
}

function setupLcuBridge() {
  lcuWatcher = new LcuWatcher()

  lcuWatcher.on('status', (status) => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('lcu:status', status)
    }

    const nowInGame = Boolean(status && status.inGame)
    if (wasLcuInGame && !nowInGame && autoToggleOverlayInGame && overlayVisible) {
      console.log(
        `[HextechDraft][Overlay] Partida finalizada (LCU fase=${status?.phase || 'None'}) → Overlay ocultado automáticamente.`
      )
      toggleOverlayWindow(false)
    }
    wasLcuInGame = nowInGame
  })

  lcuWatcher.on('champ-select', (session) => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('lcu:champ-select', session)
    }
  })

  lcuWatcher.on('match-accepted', (info) => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('lcu:match-accepted', info)
    }
  })

  ipcMain.handle('lcu:set-auto-accept', (_event, enabled) => {
    if (!lcuWatcher) return false
    return lcuWatcher.setAutoAccept(Boolean(enabled))
  })

  ipcMain.handle('lcu:get-status', () => {
    return lcuWatcher
      ? lcuWatcher.getStatus()
      : {
          connected: false,
          inChampSelect: false,
          inGame: false,
          phase: 'None',
          summonerName: null,
          port: null,
          source: null,
        }
  })

  ipcMain.handle('lcu:refresh', async () => {
    if (lcuWatcher) {
      await lcuWatcher.pollOnce()
      return lcuWatcher.getStatus()
    }
    return {
      connected: false,
      inChampSelect: false,
      inGame: false,
      phase: 'None',
      summonerName: null,
      port: null,
      source: null,
    }
  })

  ipcMain.handle('lcu:import-runes', async (_event, payload) => {
    if (!lcuWatcher) {
      return { ok: false, code: 'NOT_READY', message: 'Servicio LCU no inicializado.' }
    }
    return lcuWatcher.importRunePage(payload)
  })

  ipcMain.handle('lcu:import-item-set', async (_event, payload) => {
    if (!lcuWatcher) {
      return { ok: false, code: 'NOT_READY', message: 'Servicio LCU no inicializado.' }
    }
    return lcuWatcher.importItemSet(payload)
  })

  ipcMain.handle('lcu:scout-lobby', async () => {
    if (!lcuWatcher) {
      return {
        ok: false,
        isDemo: true,
        source: 'demo',
        message: 'Servicio LCU no inicializado.',
        players: [],
      }
    }
    return lcuWatcher.scoutViaLcu()
  })

  ipcMain.handle('riot:scout-lobby', async (_event, params) => {
    const safeParams = params && typeof params === 'object' ? params : {}
    const apiKey = typeof safeParams.apiKey === 'string' ? safeParams.apiKey : ''
    const region = typeof safeParams.region === 'string' ? safeParams.region : 'EUW1'
    const players = Array.isArray(safeParams.players) ? safeParams.players : []
    return scoutLiveLobby({
      apiKey,
      region,
      players,
      lcuWatcher,
    })
  })

  lcuWatcher.start()

  liveClientWatcher = new LiveClientWatcher()
  liveClientWatcher.on('update', (snapshot) => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('live-game:update', snapshot)
    }

    const isLiveActive = Boolean(snapshot && snapshot.active)
    if (autoToggleOverlayInGame) {
      if (!wasLiveGameActive && isLiveActive) {
        console.log(
          '[HextechDraft][Overlay] Partida iniciada (Live Client :2999) → Overlay abierto automáticamente.'
        )
        toggleOverlayWindow(true)
      } else if (wasLiveGameActive && !isLiveActive && overlayVisible) {
        console.log(
          '[HextechDraft][Overlay] Partida terminada (Live Client :2999 desconectado) → Overlay ocultado automáticamente.'
        )
        toggleOverlayWindow(false)
      }
    }
    wasLiveGameActive = isLiveActive
  })

  ipcMain.handle('live-game:get-data', () => {
    return liveClientWatcher ? liveClientWatcher.getSnapshot() : null
  })

  liveClientWatcher.start()
}

const gotSingleInstanceLock = app.requestSingleInstanceLock()
if (!gotSingleInstanceLock) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      if (mainWindow.isMinimized()) mainWindow.restore()
      mainWindow.focus()
    }
  })

  app.whenReady().then(() => {
    createMainWindow()
    createOverlayWindow()
    setupWindowIpc()
    setupMetaService()
    setupLcuBridge()
    setupOverlayShortcut()
    setupAutoUpdater()

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createMainWindow()
      }
    })
  })
}

app.on('will-quit', () => {
  if (hotkeyPoller) hotkeyPoller.stop()
  if (lcuWatcher) lcuWatcher.stop()
  if (liveClientWatcher) liveClientWatcher.stop()
})

app.on('window-all-closed', () => {
  if (hotkeyPoller) hotkeyPoller.stop()
  if (lcuWatcher) lcuWatcher.stop()
  if (liveClientWatcher) liveClientWatcher.stop()
  if (process.platform !== 'darwin') {
    app.quit()
  }
})
