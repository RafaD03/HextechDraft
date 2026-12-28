const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('hextechElectron', {
  isDesktop: true,
  getLcuStatus: () => ipcRenderer.invoke('lcu:get-status'),
  refreshLcu: () => ipcRenderer.invoke('lcu:refresh'),
  setAutoAccept: (enabled) => ipcRenderer.invoke('lcu:set-auto-accept', enabled),
  importRunes: (payload) => ipcRenderer.invoke('lcu:import-runes', payload),
  importItemSet: (payload) => ipcRenderer.invoke('lcu:import-item-set', payload),
  scoutLcuLobby: () => ipcRenderer.invoke('lcu:scout-lobby'),
  scoutLiveLobby: (params) => ipcRenderer.invoke('riot:scout-lobby', params),
  getWindowState: () => ipcRenderer.invoke('window:get-state'),
  setAlwaysOnTop: (enabled) => ipcRenderer.invoke('window:set-always-on-top', enabled),
  setCompactMode: (enabled) => ipcRenderer.invoke('window:set-compact-mode', enabled),
  getOverlayState: () => ipcRenderer.invoke('overlay:get-state'),
  toggleOverlay: (forceVisible) => ipcRenderer.invoke('overlay:toggle', forceVisible),
  setOverlayShortcut: (shortcut) => ipcRenderer.invoke('overlay:set-shortcut', shortcut),
  setOverlayScale: (scale) => ipcRenderer.invoke('overlay:set-scale', scale),
  setAutoToggleOverlay: (enabled) => ipcRenderer.invoke('overlay:set-auto-toggle', enabled),
  syncOverlayData: (data) => ipcRenderer.send('overlay:sync-data', data),
  getOverlayData: () => ipcRenderer.invoke('overlay:get-data'),
  getLiveGameData: () => ipcRenderer.invoke('live-game:get-data'),
  getMetaTierList: (patchVersion) => ipcRenderer.invoke('meta:get-tierlist', patchVersion),
  getChampionMeta: (params) => ipcRenderer.invoke('meta:get-champion', params),
  getUpdaterState: () => ipcRenderer.invoke('updater:get-state'),
  checkForUpdates: () => ipcRenderer.invoke('updater:check'),
  installUpdate: () => ipcRenderer.invoke('updater:install'),
  onUpdaterStatus: (callback) => {
    const handler = (_event, state) => callback(state)
    ipcRenderer.on('updater:status', handler)
    return () => ipcRenderer.removeListener('updater:status', handler)
  },
  onLiveGameUpdate: (callback) => {
    const handler = (_event, snapshot) => callback(snapshot)
    ipcRenderer.on('live-game:update', handler)
    return () => ipcRenderer.removeListener('live-game:update', handler)
  },
  onOverlayState: (callback) => {
    const handler = (_event, state) => callback(state)
    ipcRenderer.on('overlay:state', handler)
    return () => ipcRenderer.removeListener('overlay:state', handler)
  },
  onOverlayData: (callback) => {
    const handler = (_event, data) => callback(data)
    ipcRenderer.on('overlay:data', handler)
    return () => ipcRenderer.removeListener('overlay:data', handler)
  },
  onLcuStatus: (callback) => {
    const handler = (_event, status) => callback(status)
    ipcRenderer.on('lcu:status', handler)
    return () => ipcRenderer.removeListener('lcu:status', handler)
  },
  onChampSelect: (callback) => {
    const handler = (_event, session) => callback(session)
    ipcRenderer.on('lcu:champ-select', handler)
    return () => ipcRenderer.removeListener('lcu:champ-select', handler)
  },
  onMatchAccepted: (callback) => {
    const handler = (_event, info) => callback(info)
    ipcRenderer.on('lcu:match-accepted', handler)
    return () => ipcRenderer.removeListener('lcu:match-accepted', handler)
  },
})
