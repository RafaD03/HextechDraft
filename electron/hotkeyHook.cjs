const { spawn } = require('node:child_process')
const { EventEmitter } = require('node:events')

const VALID_SHORTCUTS = new Set(['F8', 'Insert', 'F9', 'Ctrl+Shift+H'])

/**
 * Low-level Windows hotkey watcher using Win32 user32.dll GetAsyncKeyState.
 * Unlike Electron's standard globalShortcut (RegisterHotKey), GetAsyncKeyState reads
 * hardware key state directly and works reliably even when League of Legends (DirectX / elevated)
 * is focused in the foreground, without injecting a WH_KEYBOARD_LL DLL hook.
 */
class WindowsHotkeyHook extends EventEmitter {
  constructor() {
    super()
    this.proc = null
    this.shortcut = 'F8'
    this.running = false
    this.buffer = ''
  }

  start(initialShortcut = 'F8') {
    this.shortcut = VALID_SHORTCUTS.has(initialShortcut) ? initialShortcut : 'F8'
    if (process.platform !== 'win32') return false
    if (this.proc) {
      this.setShortcut(this.shortcut)
      return true
    }

    const psScript = `
Add-Type @"
using System;
using System.Runtime.InteropServices;
public static class HextechKeyPoll {
  [DllImport("user32.dll")]
  public static extern short GetAsyncKeyState(int vKey);
}
"@
$mode = "${this.shortcut}"
$wasDown = $false
$readerTask = [Console]::In.ReadLineAsync()
while ($true) {
  if ($readerTask.IsCompleted) {
    $line = $readerTask.Result
    if ($null -eq $line -or $line -eq "QUIT") { break }
    $trimmed = $line.Trim()
    if ($trimmed.StartsWith("SET:")) {
      $mode = $trimmed.Substring(4)
      $wasDown = $false
    }
    $readerTask = [Console]::In.ReadLineAsync()
  }

  $isDown = $false
  if ($mode -eq "F8") {
    $isDown = (([HextechKeyPoll]::GetAsyncKeyState(0x77) -band 0x8000) -ne 0)
  } elseif ($mode -eq "Insert") {
    $isDown = (([HextechKeyPoll]::GetAsyncKeyState(0x2D) -band 0x8000) -ne 0)
  } elseif ($mode -eq "F9") {
    $isDown = (([HextechKeyPoll]::GetAsyncKeyState(0x78) -band 0x8000) -ne 0)
  } elseif ($mode -eq "Ctrl+Shift+H") {
    $ctrl = (([HextechKeyPoll]::GetAsyncKeyState(0x11) -band 0x8000) -ne 0)
    $shift = (([HextechKeyPoll]::GetAsyncKeyState(0x10) -band 0x8000) -ne 0)
    $hKey = (([HextechKeyPoll]::GetAsyncKeyState(0x48) -band 0x8000) -ne 0)
    $isDown = ($ctrl -and $shift -and $hKey)
  }

  if ($isDown -and -not $wasDown) {
    [Console]::Out.WriteLine("PRESSED:" + $mode)
    [Console]::Out.Flush()
  }
  $wasDown = $isDown
  Start-Sleep -Milliseconds 35
}
`.trim()

    try {
      this.proc = spawn(
        'powershell.exe',
        ['-NoProfile', '-NonInteractive', '-WindowStyle', 'Hidden', '-Command', psScript],
        {
          windowsHide: true,
          stdio: ['pipe', 'pipe', 'ignore'],
        }
      )

      this.running = true

      this.proc.stdout.on('data', (chunk) => {
        this.buffer += chunk.toString('utf8')
        const lines = this.buffer.split(/\r?\n/)
        this.buffer = lines.pop() || ''
        for (const line of lines) {
          const trimmed = line.trim()
          if (trimmed.startsWith('PRESSED:')) {
            const pressedKey = trimmed.slice('PRESSED:'.length)
            this.emit('pressed', pressedKey)
          }
        }
      })

      this.proc.on('exit', () => {
        this.proc = null
        this.running = false
      })

      this.proc.on('error', () => {
        this.proc = null
        this.running = false
      })

      return true
    } catch {
      this.proc = null
      this.running = false
      return false
    }
  }

  setShortcut(nextShortcut) {
    const safe = VALID_SHORTCUTS.has(nextShortcut) ? nextShortcut : 'F8'
    this.shortcut = safe
    if (this.proc && this.proc.stdin && !this.proc.stdin.destroyed) {
      try {
        this.proc.stdin.write(`SET:${safe}\n`)
      } catch {
        // Ignore pipe error
      }
    }
  }

  stop() {
    this.running = false
    if (this.proc) {
      try {
        if (this.proc.stdin && !this.proc.stdin.destroyed) {
          this.proc.stdin.write('QUIT\n')
          this.proc.stdin.end()
        }
      } catch {
        // Ignore
      }
      try {
        this.proc.kill()
      } catch {
        // Ignore
      }
      this.proc = null
    }
  }
}

module.exports = {
  WindowsHotkeyHook,
}
