import { circuit } from '../data/circuit'
import { useStore } from '../state/store'

export function Header() {
  const stepIndex = useStore((s) => s.stepIndex)
  const reset = useStore((s) => s.reset)
  const total = circuit.steps.length
  const percent = Math.round(((stepIndex + 1) / total) * 100)

  return (
    <header className="flex items-center gap-4 border-b border-slate-200 bg-white px-4 py-2">
      <h1 className="min-w-0 flex-1 truncate text-base font-bold" title={circuit.meta.title}>
        {circuit.meta.title}
      </h1>
      <p className="shrink-0 text-sm text-slate-600" aria-live="polite" data-testid="progress">
        Step {stepIndex + 1} / {total} · {percent} %
      </p>
      <button
        type="button"
        onClick={reset}
        aria-label="Reset progress and go back to the first step"
        className="shrink-0 rounded-md border border-slate-300 px-3 py-1 text-sm hover:bg-slate-100"
      >
        Reset
      </button>
    </header>
  )
}
