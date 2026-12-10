import { Viewport } from './scene/Viewport'
import { startHashSync } from './state/hash'
import { useKeyboard } from './ui/useKeyboard'
import { Header } from './ui/Header'
import { SidePanel } from './ui/SidePanel'
import { StepBar } from './ui/StepBar'

// before the first render, so a deep link opens straight on its step
startHashSync()

export function App() {
  useKeyboard()
  return (
    <div className="flex h-dvh flex-col">
      <Header />
      <main className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <div className="h-[55vh] shrink-0 lg:h-auto lg:min-w-0 lg:flex-1 lg:shrink">
          <Viewport />
        </div>
        <SidePanel />
      </main>
      <StepBar />
    </div>
  )
}
