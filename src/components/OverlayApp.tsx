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
      <div className="p-2">
        <div className="w-[374px] rounded-2xl border border-[#c8aa6e]/40 bg-[#090e1a]/88 px-4 py-3 text-xs text-slate-300 backdrop-blur-md">
          Sincronizando datos con HextechDraft... ({shortcut} para ocultar)
        </div>
      </div>
    )
  }

  return (
    <div className="p-2">
      <OverlayHud data={data} shortcut={shortcut} />
    </div>
  )
}
