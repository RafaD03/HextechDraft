import { Suspense, lazy } from 'react'

const App = lazy(() => import('./App.tsx'))
const OverlayApp = lazy(() =>
  import('./components/OverlayApp.tsx').then((m) => ({ default: m.OverlayApp }))
)

export function RootEntry({ isOverlayMode }: { isOverlayMode: boolean }) {
  return (
    <Suspense fallback={null}>
      {isOverlayMode ? <OverlayApp /> : <App />}
    </Suspense>
  )
}
