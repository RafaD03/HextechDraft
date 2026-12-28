const { EventEmitter } = require('node:events')

const VK_F8 = 0x77
const VK_INSERT = 0x2d
const VK_F9 = 0x78
const VK_CONTROL = 0x11
const VK_SHIFT = 0x10
const VK_H = 0x48

const POLL_INTERVAL_MS = 50
const VALID_SHORTCUTS = new Set(['F8', 'Insert', 'F9', 'Ctrl+Shift+H'])

/**
 * Lightweight in-process Windows hotkey poller using `koffi` -> `user32.dll` `GetAsyncKeyState`.
 * Does NOT install any global hook (`WH_KEYBOARD_LL`) or Win32 `RegisterHotKey` (`globalShortcut`),
 * allowing reliable detection of `F8` (0x77) and `Insert` (0x2D) even while League of Legends
 * (with Riot Vanguard) is focused in the foreground.
 */
class WindowsHotkeyPoller extends EventEmitter {
  constructor() {
    super()
    this.timer = null
    this.running = false
    this.shortcut = 'F8'
    this.getAsyncKeyState = null
    this.prevStates = {
      F8: false,
      Insert: false,
      F9: false,
      'Ctrl+Shift+H': false,
    }
  }

  _initNative() {
    if (this.getAsyncKeyState) return true
    if (process.platform !== 'win32') return false
    try {
      const koffi = require('koffi')
      const user32 = koffi.load('user32.dll')
      this.getAsyncKeyState = user32.func('short __stdcall GetAsyncKeyState(int vKey)')
      return true
    } catch (err) {
      console.error('[HextechDraft][Hotkey] Error cargando koffi/user32.dll:', err)
      this.getAsyncKeyState = null
      return false
    }
  }

  _isVkDown(vKey) {
    if (!this.getAsyncKeyState) return false
    return (this.getAsyncKeyState(vKey) & 0x8000) !== 0
  }

  start(initialShortcut = 'F8') {
    this.shortcut = VALID_SHORTCUTS.has(initialShortcut) ? initialShortcut : 'F8'
    if (process.platform !== 'win32') return false
    if (!this._initNative()) return false
    if (this.timer) return true

    // Capture initial key states so already-held keys don't falsely trigger on startup
    this.prevStates = {
      F8: this._isVkDown(VK_F8),
      Insert: this._isVkDown(VK_INSERT),
      F9: this._isVkDown(VK_F9),
      'Ctrl+Shift+H':
        this._isVkDown(VK_CONTROL) && this._isVkDown(VK_SHIFT) && this._isVkDown(VK_H),
    }

    this.running = true
    console.log(
      `[HextechDraft][Hotkey] Polling GetAsyncKeyState (user32.dll via koffi) iniciado cada ${POLL_INTERVAL_MS}ms · Escuchando F8 (0x77), Insert (0x2D) y atajo activo (${this.shortcut}).`
    )

    this.timer = setInterval(() => {
      if (!this.running || !this.getAsyncKeyState) return

      // Always poll F8 (0x77) and Insert (0x2D) + any extra shortcut chosen in Settings
      const checks = [
        { name: 'F8', vkLabel: '0x77', down: this._isVkDown(VK_F8) },
        { name: 'Insert', vkLabel: '0x2D', down: this._isVkDown(VK_INSERT) },
      ]

      if (this.shortcut === 'F9') {
        checks.push({ name: 'F9', vkLabel: '0x78', down: this._isVkDown(VK_F9) })
      } else if (this.shortcut === 'Ctrl+Shift+H') {
        checks.push({
          name: 'Ctrl+Shift+H',
          vkLabel: '0x11+0x10+0x48',
          down:
            this._isVkDown(VK_CONTROL) &&
            this._isVkDown(VK_SHIFT) &&
            this._isVkDown(VK_H),
        })
      }

      for (const item of checks) {
        const wasDown = Boolean(this.prevStates[item.name])
        this.prevStates[item.name] = item.down
        // Rising-edge detection: fire once per physical key press
        if (item.down && !wasDown) {
          console.log(
            `[HextechDraft][Hotkey] Pulsación detectada (GetAsyncKeyState): ${item.name} (VK=${item.vkLabel})`
          )
          this.emit('pressed', item.name)
        }
      }
    }, POLL_INTERVAL_MS)

    if (typeof this.timer.unref === 'function') {
      this.timer.unref()
    }

    return true
  }

  setShortcut(nextShortcut) {
    const safe = VALID_SHORTCUTS.has(nextShortcut) ? nextShortcut : 'F8'
    this.shortcut = safe
    if (safe === 'F8') {
      this.prevStates[safe] = this._isVkDown(VK_F8)
    } else if (safe === 'Insert') {
      this.prevStates[safe] = this._isVkDown(VK_INSERT)
    } else if (safe === 'F9') {
      this.prevStates[safe] = this._isVkDown(VK_F9)
    } else if (safe === 'Ctrl+Shift+H') {
      this.prevStates[safe] =
        this._isVkDown(VK_CONTROL) &&
        this._isVkDown(VK_SHIFT) &&
        this._isVkDown(VK_H)
    }
    console.log(
      `[HextechDraft][Hotkey] Atajo principal actualizado a ${safe} (F8 e Insert siguen activos por polling).`
    )
  }

  stop() {
    this.running = false
    if (this.timer) {
      clearInterval(this.timer)
      this.timer = null
    }
  }
}

module.exports = {
  WindowsHotkeyPoller,
  WindowsHotkeyHook: WindowsHotkeyPoller,
  VK_F8,
  VK_INSERT,
  POLL_INTERVAL_MS,
}
