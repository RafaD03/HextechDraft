import { useEffect, useState } from 'react'
import type { OverlayDataSnapshot, OverlayShortcut } from '../types/lol'
import { OverlayHud } from './OverlayHud'

export function OverlayApp() {
  const [data, setData] = useState<OverlayDataSnapshot | null>(null)
  const [shortcut, setShortcut] = useState<OverlayShortcut>('F8')

  useEffect(() => {
    const api = window.hextechElectron
    if (!api) return

    let active = true
    api
      .getOverlayData()
      .then((initial) => {
        if (active && initial) {
          setData(initial)
          if (initial.shortcut) setShortcut(initial.shortcut)
        }
      })
      .catch(() => {})

    api
      .getOverlayState?.()
      .then((st) => {
        if (active && st?.shortcut) setShortcut(st.shortcut)
      })
      .catch(() => {})

    const unsubData = api.onOverlayData((next) => {
      setData(next)
      if (next.shortcut) setShortcut(next.shortcut)
    })

    const unsubState = api.onOverlayState?.((st) => {
      if (st?.shortcut) setShortcut(st.shortcut)
    })

    return () => {
      active = false
      unsubData()
      if (unsubState) unsubState()
    }
  }, [])

  if (!data) {
    return (
      <div className="p-1.5">
        <div className="w-[316px] rounded-xl border border-[#c8aa6e]/40 bg-[#090e1a]/90 px-3 py-2 text-[11px] text-slate-300 backdrop-blur-md">
          Sincronizando con HextechDraft... ({shortcut} para ocultar)
        </div>
      </div>
    )
  }

  return (
    <div className="p-1.5">
      <OverlayHud data={data} shortcut={shortcut} />
    </div>
  )
}
