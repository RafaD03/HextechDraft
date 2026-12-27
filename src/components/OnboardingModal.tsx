import {
  ChevronLeft,
  ChevronRight,
  Download,
  Layers,
  Monitor,
  Radar,
  Sparkles,
  Star,
  X,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import type { OverlayShortcut } from '../types/lol'

interface OnboardingModalProps {
  isOpen: boolean
  overlayShortcut: OverlayShortcut
  onClose: () => void
}

export function OnboardingModal({
  isOpen,
  overlayShortcut,
  onClose,
}: OnboardingModalProps) {
  const [step, setStep] = useState(0)

  useEffect(() => {
    if (!isOpen) return
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [isOpen, onClose])

  if (!isOpen) return null

  const steps = [
    {
      badge: 'Paso 1 de 4 · Conexión Automática',
      title: 'Conectado en vivo a League of Legends',
      icon: <Radar className="h-6 w-6 text-emerald-400" />,
      description:
        'HextechDraft detecta automáticamente cuando abres el cliente de LoL mediante la LCU API local, sin configuraciones complejas ni API Keys.',
      bullets: [
        'Sincroniza al instante tu posición asignada, tus aliados y los campeones rivales en Selección de Campeones.',
        'Activa el Scouting Automático por LCU para detectar OTPs, rachas de victorias, jugadores tilted y posibles autofill.',
        'Si el cliente está cerrado, puedes usarlo en modo manual cuando quieras.',
      ],
    },
    {
      badge: 'Paso 2 de 4 · Draft Inteligente',
      title: 'Tu Champion Pool, Counters y Bans',
      icon: <Star className="h-6 w-6 fill-amber-300 text-amber-300" />,
      description:
        'Personaliza tus campeones favoritos por posición en «Mi Pool» para que el recomendador piense exactamente como tú juegas.',
      bullets: [
        'Prioriza tus mejores picks del Champion Pool frente al equipo enemigo con explicación del porqué del match-up.',
        'Sugiere el Top 3 de Bans para proteger tu pool y frenar las mayores amenazas del parche actual.',
        'Analiza el balance AD/AP, CC y Frontline 5v5 y muestra alertas críticas del draft.',
      ],
    },
    {
      badge: 'Paso 3 de 4 · 1 Clic en Cliente',
      title: 'Importación real de Runas y Builds',
      icon: <Download className="h-6 w-6 text-[#0ac8b9]" />,
      description:
        'Olvídate de copiar runas o buscar builds con prisa durante los últimos segundos del draft.',
      bullets: [
        'Elige entre 3 páginas de runas por campeón (Estándar, Anti-Tanque/Agresiva y Defensiva) e impórtalas con un clic.',
        'Envía la Build Situacional (Botas + Core + Situacionales) directamente a tus Sets de Objetos de LoL.',
        'Consulta la Estrategia de Línea post-pick y el orden de habilidades adaptado a tu rival directo.',
      ],
    },
    {
      badge: `Paso 4 de 4 · Overlay In-Game (${overlayShortcut})`,
      title: 'HUD Flotante y Asesor en Tiempo Real',
      icon: <Layers className="h-6 w-6 text-[#c8aa6e]" />,
      description: `Pulsa ${overlayShortcut} en cualquier momento dentro de la partida para mostrar u ocultar el Overlay minimalista sin robar el foco al juego.`,
      bullets: [
        'Muestra tu plan de línea, orden de habilidades, build recomendada y scouting rival de un vistazo.',
        'En partida, el Asesor de Siguiente Objeto analiza tu oro actual, tu inventario y los objetos/KDA rivales cada 4.5s.',
        'Puedes cambiar el atajo del Overlay (F8, Insert, F9 o Ctrl+Shift+H) al instante desde Ajustes (⚙).',
      ],
      tip: 'Importante: configura League of Legends en modo Vídeo → «Sin bordes» (Borderless) para que Windows muestre el Overlay por encima del juego.',
    },
  ]

  const current = steps[step]
  const isLast = step === steps.length - 1

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl overflow-hidden rounded-2xl border border-[#c8aa6e]/45 bg-[#0f1626] shadow-2xl shadow-black/90"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Branded Header with Official Logo */}
        <div className="relative flex items-center justify-between border-b border-slate-800 bg-gradient-to-r from-[#131e36] via-[#10192d] to-[#162038] px-6 py-4">
          <div className="flex items-center gap-3.5">
            <img
              src="./logo.png"
              alt="HextechDraft"
              className="h-14 w-14 rounded-xl border-2 border-[#c8aa6e]/65 object-cover shadow-lg shadow-[#c8aa6e]/15"
            />
            <div>
              <div className="flex items-center gap-2">
                <span className="font-display text-2xl font-bold tracking-wider text-[#f0e6d2]">
                  HEXTECH<span className="text-[#0ac8b9]">DRAFT</span>
                </span>
                <span className="rounded border border-[#c8aa6e]/40 bg-[#c8aa6e]/15 px-1.5 py-0.5 text-[10px] font-bold text-[#c8aa6e] uppercase">
                  v1.0
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Guía rápida de inicio · Tu asistente de Draft e In-Game
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-white"
            aria-label="Cerrar guía de bienvenida"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Step Body */}
        <div className="p-6">
          <div className="mb-3 flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#0ac8b9]/35 bg-[#0ac8b9]/10 px-2.5 py-1 text-[11px] font-bold text-[#0ac8b9]">
              <Sparkles className="h-3 w-3" />
              {current.badge}
            </span>

            {/* Step Dots */}
            <div className="flex items-center gap-1.5">
              {steps.map((_, idx) => (
                <button
                  key={idx}
                  onClick={() => setStep(idx)}
                  aria-label={`Ir al paso ${idx + 1}`}
                  className={`h-2 rounded-full transition-all ${
                    idx === step
                      ? 'w-6 bg-[#0ac8b9]'
                      : idx < step
                        ? 'w-2 bg-[#c8aa6e]/70'
                        : 'w-2 bg-slate-700 hover:bg-slate-600'
                  }`}
                />
              ))}
            </div>
          </div>

          <div className="flex items-start gap-3.5">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-slate-700/90 bg-[#141f35]">
              {current.icon}
            </div>
            <div>
              <h3 className="font-display text-xl font-bold tracking-wide text-[#f0e6d2]">
                {current.title}
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-300">
                {current.description}
              </p>
            </div>
          </div>

          <ul className="mt-4 space-y-2.5 rounded-xl border border-slate-800/90 bg-[#0b111e]/85 p-4">
            {current.bullets.map((item, i) => (
              <li
                key={i}
                className="flex items-start gap-2.5 text-xs leading-relaxed text-slate-300"
              >
                <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[#0ac8b9]" />
                <span>{item}</span>
              </li>
            ))}
          </ul>

          {current.tip && (
            <div className="mt-3.5 flex items-start gap-2.5 rounded-xl border border-amber-400/40 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-100">
              <Monitor className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
              <span>{current.tip}</span>
            </div>
          )}
        </div>

        {/* Footer Controls */}
        <div className="flex items-center justify-between border-t border-slate-800 bg-[#131c30] px-6 py-3.5">
          <button
            onClick={onClose}
            className="text-xs font-medium text-slate-400 transition hover:text-slate-200"
          >
            Saltar guía
          </button>

          <div className="flex items-center gap-2">
            {step > 0 && (
              <button
                onClick={() => setStep((s) => Math.max(0, s - 1))}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-[#141d30] px-3.5 py-2 text-xs font-semibold text-slate-200 transition hover:border-slate-500"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Anterior
              </button>
            )}
            {isLast ? (
              <button
                onClick={onClose}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#0ac8b9] to-[#0891b2] px-5 py-2 text-xs font-bold text-slate-950 shadow-lg shadow-[#0ac8b9]/20 transition hover:brightness-110"
              >
                ¡Empezar a usar HextechDraft!
              </button>
            ) : (
              <button
                onClick={() => setStep((s) => Math.min(steps.length - 1, s + 1))}
                className="inline-flex items-center gap-1 rounded-xl bg-[#0ac8b9] px-4 py-2 text-xs font-bold text-slate-950 transition hover:brightness-110"
              >
                Siguiente
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
