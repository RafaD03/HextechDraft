const { app, BrowserWindow, globalShortcut, ipcMain, screen, shell } = require('electron')
const { autoUpdater } = require('electron-updater')
const path = require('node:path')
const { LcuWatcher } = require('./lcu.cjs')
const { LiveClientWatcher } = require('./liveClient.cjs')
const { MetaService } = require('./metaService.cjs')
const { WindowsHotkeyHook } = require('./hotkeyHook.cjs')
const { scoutLiveLobby } = require('./riotApi.cjs')

const DEFAULT_OVERLAY_SHORTCUT = 'F8'
const SHORTCUT_TO_ACCELERATOR = {
  F8: 'F8',
  Insert: 'Insert',
  F9: 'F9',
  'Ctrl+Shift+H': 'CommandOrControl+Shift+H',
}

let mainWindow = null
let overlayWindow = null
let lcuWatcher = null
let liveClientWatcher = null
let metaService = null
let hotkeyHook = null
let lastHotkeyToggleAt = 0
let savedNormalBounds = { width: 1440, height: 920 }
let latestOverlayData = null
let overlayVisible = false
let activeOverlayShortcut = DEFAULT_OVERLAY_SHORTCUT
let activeAccelerator = SHORTCUT_TO_ACCELERATOR[DEFAULT_OVERLAY_SHORTCUT]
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
  const devUrlArg = process.argv.find((a) => a.startsWith('--dev-url='))
  return (
    (devUrlArg ? devUrlArg.slice('--dev-url='.length) : null) ||
    process.env.VITE_DEV_SERVER_URL ||
    null
  )
}

function getOverlayStatePayload() {
  return {
    visible: overlayVisible,
    shortcutRegistered,
    shortcut: activeOverlayShortcut,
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
      shell.openExternal(url)
    }
    return { action: 'deny' }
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

  const primaryDisplay = screen.getPrimaryDisplay()
  const { x, y, width } = primaryDisplay.workArea
  const overlayWidth = 390
  const overlayHeight = 690

  overlayWindow = new BrowserWindow({
    width: overlayWidth,
    height: overlayHeight,
    x: Math.max(x + 16, x + width - overlayWidth - 20),
    y: y + 20,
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
  overlayWindow.setAlwaysOnTop(true, 'screen-saver')
  overlayWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true })
  overlayWindow.setIgnoreMouseEvents(true, { forward: true })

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
    if (latestOverlayData && overlayWindow && !overlayWindow.isDestroyed()) {
      overlayWindow.webContents.send('overlay:data', latestOverlayData)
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
    // showInactive() displays overlay without stealing game focus!
    win.showInactive()
    win.moveTop()
    overlayVisible = true
  } else {
    win.hide()
    overlayVisible = false
  }

  notifyOverlayState()
  return getOverlayStatePayload()
}

function handleOverlayHotkeyTrigger() {
  const now = Date.now()
  // Debounce so if both globalShortcut and Win32 GetAsyncKeyState fire together, it toggles once
  if (now - lastHotkeyToggleAt < 300) return
  lastHotkeyToggleAt = now
  toggleOverlayWindow()
}

function registerOverlayShortcut(shortcutLabel = DEFAULT_OVERLAY_SHORTCUT) {
  const safeLabel = Object.prototype.hasOwnProperty.call(
    SHORTCUT_TO_ACCELERATOR,
    shortcutLabel
  )
    ? shortcutLabel
    : DEFAULT_OVERLAY_SHORTCUT
  const nextAccelerator = SHORTCUT_TO_ACCELERATOR[safeLabel]

  try {
    if (activeAccelerator && globalShortcut.isRegistered(activeAccelerator)) {
      globalShortcut.unregister(activeAccelerator)
    }
  } catch {
    // Ignore unregister errors
  }

  activeOverlayShortcut = safeLabel
  activeAccelerator = nextAccelerator

  let standardRegistered = false
  try {
    standardRegistered = globalShortcut.register(nextAccelerator, () => {
      handleOverlayHotkeyTrigger()
    })
  } catch {
    standardRegistered = false
  }

  if (hotkeyHook) {
    hotkeyHook.setShortcut(safeLabel)
  }

  shortcutRegistered = Boolean(standardRegistered || (hotkeyHook && hotkeyHook.running))
  notifyOverlayState()
  return getOverlayStatePayload()
}

function setupOverlayShortcut() {
  if (process.platform === 'win32') {
    hotkeyHook = new WindowsHotkeyHook()
    hotkeyHook.on('pressed', () => {
      handleOverlayHotkeyTrigger()
    })
    hotkeyHook.start(DEFAULT_OVERLAY_SHORTCUT)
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
      if (!championKey || !role) return null
      return await metaService.getChampionMeta(championKey, role, patchVersion)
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
  })

  lcuWatcher.on('champ-select', (session) => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('lcu:champ-select', session)
    }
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
    return scoutLiveLobby({
      ...(params || {}),
      lcuWatcher,
    })
  })

  lcuWatcher.start()

  liveClientWatcher = new LiveClientWatcher()
  liveClientWatcher.on('update', (snapshot) => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('live-game:update', snapshot)
    }
  })

  ipcMain.handle('live-game:get-data', () => {
    return liveClientWatcher ? liveClientWatcher.getSnapshot() : null
  })

  liveClientWatcher.start()
}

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

app.on('will-quit', () => {
  globalShortcut.unregisterAll()
  if (hotkeyHook) hotkeyHook.stop()
  if (lcuWatcher) lcuWatcher.stop()
  if (liveClientWatcher) liveClientWatcher.stop()
})

app.on('window-all-closed', () => {
  if (hotkeyHook) hotkeyHook.stop()
  if (lcuWatcher) lcuWatcher.stop()
  if (liveClientWatcher) liveClientWatcher.stop()
  if (process.platform !== 'darwin') {
    app.quit()
  }
})
