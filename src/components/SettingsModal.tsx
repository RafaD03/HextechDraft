import {
  Eye,
  EyeOff,
  Globe,
  Keyboard,
  KeyRound,
  Loader2,
  RefreshCw,
  Save,
  Settings,
  Trash2,
  X,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { OVERLAY_SHORTCUT_OPTIONS, RIOT_REGIONS } from '../data/constants'
import type {
  OverlayShortcut,
  RiotApiSettings,
  RiotRegion,
  UpdaterState,
} from '../types/lol'

interface SettingsModalProps {
  isOpen: boolean
  settings: RiotApiSettings
  updaterState: UpdaterState
  isDesktop: boolean
  onCheckUpdates: () => void
  onInstallUpdate: () => void
  onSave: (next: RiotApiSettings) => void
  onClose: () => void
}

export function SettingsModal({
  isOpen,
  settings,
  updaterState,
  isDesktop,
  onCheckUpdates,
  onInstallUpdate,
  onSave,
  onClose,
}: SettingsModalProps) {
  const [apiKey, setApiKey] = useState(settings.apiKey)
  const [region, setRegion] = useState<RiotRegion>(settings.region)
  const [overlayShortcut, setOverlayShortcut] = useState<OverlayShortcut>(
    settings.overlayShortcut
  )
  const [showKey, setShowKey] = useState(false)

  useEffect(() => {
    if (!isOpen) return
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [isOpen, onClose])

  if (!isOpen) return null

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    onSave({
      apiKey: apiKey.trim(),
      region,
      overlayShortcut,
    })
    onClose()
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg overflow-hidden rounded-2xl border border-[#c8aa6e]/40 bg-[#0f1626] shadow-2xl shadow-black/80"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between border-b border-slate-800 bg-[#131c30] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#0ac8b9]/40 bg-[#0ac8b9]/15">
              <Settings className="h-5 w-5 text-[#0ac8b9]" />
            </div>
            <div>
              <h3 className="font-display text-xl font-bold tracking-wide text-[#f0e6d2]">
                Ajustes · Overlay & Riot API
              </h3>
              <p className="text-xs text-slate-400">
                Personaliza el atajo global del Overlay y tu configuración regional.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-white"
            aria-label="Cerrar ajustes"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          {/* Quick Overlay Shortcut Selector */}
          <div>
            <label className="mb-2 flex items-center gap-1.5 text-xs font-bold text-slate-300">
              <Keyboard className="h-3.5 w-3.5 text-[#0ac8b9]" />
              Atajo global del Overlay In-Game
            </label>
            <div className="grid grid-cols-2 gap-2">
              {OVERLAY_SHORTCUT_OPTIONS.map((opt) => {
                const selected = overlayShortcut === opt.id
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setOverlayShortcut(opt.id)}
                    className={`flex flex-col items-start rounded-xl border px-3 py-2 text-left transition ${
                      selected
                        ? 'border-[#0ac8b9] bg-[#0ac8b9]/15 text-[#f0e6d2] shadow-sm shadow-[#0ac8b9]/10'
                        : 'border-slate-800 bg-[#141d30] text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <kbd
                        className={`rounded border px-1.5 py-0.5 font-mono text-xs font-bold ${
                          selected
                            ? 'border-[#0ac8b9]/60 bg-[#0b1525] text-[#0ac8b9]'
                            : 'border-slate-700 bg-slate-900 text-slate-200'
                        }`}
                      >
                        {opt.label}
                      </kbd>
                      {opt.id === 'F8' && (
                        <span className="text-[10px] font-semibold text-[#c8aa6e]">
                          Por defecto
                        </span>
                      )}
                    </div>
                    <span className="mt-1 text-[10px] text-slate-400">{opt.hint}</span>
                  </button>
                )
              })}
            </div>
            <p className="mt-1.5 text-[11px] text-slate-400">
              Se aplica al instante en Electron sin reiniciar la aplicación y evita conflictos con los controles de League of Legends.
            </p>
          </div>

          <div className="h-px bg-slate-800" />

          {/* Region Selector */}
          <div>
            <label
              htmlFor="riot-region-select"
              className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-slate-300"
            >
              <Globe className="h-3.5 w-3.5 text-[#0ac8b9]" />
              Región / Servidor de League of Legends
            </label>
            <select
              id="riot-region-select"
              value={region}
              onChange={(e) => setRegion(e.target.value as RiotRegion)}
              className="w-full rounded-xl border border-slate-700/80 bg-[#141d30] px-3 py-2.5 text-sm text-slate-100 outline-none focus:border-[#0ac8b9]/70"
            >
              {RIOT_REGIONS.map((r) => (
                <option key={r.id} value={r.id} className="bg-[#0f1626]">
                  {r.id} — {r.label}
                </option>
              ))}
            </select>
          </div>

          {/* Optional API Key Input */}
          <div>
            <label
              htmlFor="riot-api-key-input"
              className="mb-1.5 flex items-center justify-between text-xs font-bold text-slate-300"
            >
              <span className="flex items-center gap-1.5">
                <KeyRound className="h-3.5 w-3.5 text-[#c8aa6e]" />
                Riot API Key (Respaldo opcional)
              </span>
              {apiKey && (
                <button
                  type="button"
                  onClick={() => setApiKey('')}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-rose-300 hover:text-rose-200"
                >
                  <Trash2 className="h-3 w-3" />
                  Borrar clave
                </button>
              )}
            </label>
            <div className="relative">
              <input
                id="riot-api-key-input"
                type={showKey ? 'text' : 'password'}
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="RGAPI-xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
                autoComplete="off"
                className="w-full rounded-xl border border-slate-700/80 bg-[#141d30] py-2.5 pr-10 pl-3.5 font-mono text-xs text-slate-100 placeholder-slate-500 outline-none focus:border-[#0ac8b9]/70"
              />
              <button
                type="button"
                onClick={() => setShowKey((v) => !v)}
                className="absolute top-1/2 right-3 -translate-y-1/2 text-slate-400 hover:text-white"
                aria-label={showKey ? 'Ocultar clave' : 'Mostrar clave'}
              >
                {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            <p className="mt-1.5 text-[11px] leading-relaxed text-slate-400">
              <strong className="text-emerald-300">No es obligatoria:</strong> el scouting funciona 100% automático vía LCU API sin API Key.
            </p>
          </div>

          {/* App Version & Manual Update Check */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-[#0b111e]/90 px-3.5 py-2.5">
            <div className="min-w-0">
              <div className="text-xs font-bold text-[#f0e6d2]">
                HextechDraft v{updaterState.currentVersion}
              </div>
              <p className="truncate text-[11px] text-slate-400">
                {updaterState.message ||
                  'Actualizaciones automáticas conectadas a GitHub Releases.'}
              </p>
            </div>

            {isDesktop && (
              updaterState.status === 'downloaded' ? (
                <button
                  type="button"
                  onClick={onInstallUpdate}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-emerald-400 px-3 py-1.5 text-[11px] font-bold text-slate-950 transition hover:brightness-110"
                >
                  <RefreshCw className="h-3 w-3" />
                  Reiniciar y actualizar
                </button>
              ) : (
                <button
                  type="button"
                  disabled={
                    updaterState.status === 'checking' ||
                    updaterState.status === 'downloading'
                  }
                  onClick={onCheckUpdates}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-700 bg-[#141d30] px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 transition hover:border-[#0ac8b9]/60 hover:text-[#0ac8b9] disabled:opacity-60"
                >
                  {updaterState.status === 'checking' ||
                  updaterState.status === 'downloading' ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <RefreshCw className="h-3 w-3" />
                  )}
                  Buscar actualizaciones
                </button>
              )
            )}
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-slate-800 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-700 bg-[#141d30] px-4 py-2 text-xs font-semibold text-slate-300 transition hover:text-white"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0ac8b9] px-4 py-2 text-xs font-bold text-slate-950 transition hover:brightness-110"
            >
              <Save className="h-3.5 w-3.5" />
              Guardar ajustes
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
