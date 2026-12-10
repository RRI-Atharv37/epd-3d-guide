import { useEffect, useRef } from 'react'
import { circuit } from '../data/circuit'
import type { Phase, Step } from '../data/schema'
import { useStore } from '../state/store'
import { PHASE_INFO } from './phases'

/** Consecutive steps of the same phase are shown as one group. */
const groups: { phase: Phase; steps: { step: Step; index: number }[] }[] = []
circuit.steps.forEach((step, index) => {
  const last = groups[groups.length - 1]
  if (last?.phase === step.phase) last.steps.push({ step, index })
  else groups.push({ phase: step.phase, steps: [{ step, index }] })
})

const navButton =
  'shrink-0 rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-semibold hover:bg-slate-100 disabled:opacity-40'

export function StepBar() {
  const stepIndex = useStore((s) => s.stepIndex)
  const completed = useStore((s) => s.completed)
  const { prev, next, goTo } = useStore.getState()
  const strip = useRef<HTMLDivElement>(null)

  // keep the current dot visible on narrow screens
  useEffect(() => {
    const box = strip.current
    const dot = box?.querySelector<HTMLElement>('[aria-current="step"]')
    if (box && dot) {
      const offset = dot.getBoundingClientRect().left - box.getBoundingClientRect().left
      box.scrollLeft += offset - box.clientWidth / 2
    }
  }, [stepIndex])

  return (
    <nav
      aria-label="Assembly steps"
      data-testid="step-bar"
      className="flex items-center gap-3 border-t border-slate-200 bg-white px-3 py-2"
    >
      <button
        type="button"
        className={navButton}
        onClick={prev}
        disabled={stepIndex === 0}
        aria-label="Previous step"
      >
        ◀ Prev
      </button>
      <div ref={strip} className="min-w-0 flex-1 overflow-x-auto py-1">
        <div className="mx-auto flex w-max items-center gap-2.5">
          {groups.map((group, g) => (
            <div
              key={g}
              className="flex items-center gap-0.5"
              title={PHASE_INFO[group.phase].label}
            >
              {group.steps.map(({ step, index }) => {
                const colour = PHASE_INFO[step.phase].colour
                const current = index === stepIndex
                const done = !!completed[step.id]
                return (
                  <button
                    key={step.id}
                    type="button"
                    onClick={() => goTo(index)}
                    aria-label={`Step ${index + 1}: ${step.title}${done ? ' (done)' : ''}`}
                    aria-current={current ? 'step' : undefined}
                    title={`${step.id} · ${step.title}`}
                    className="grid h-5 w-4 place-items-center rounded"
                  >
                    <span
                      className={`block rounded-full border-2 ${current ? 'h-4 w-4 ring-2 ring-emerald-500 ring-offset-1' : 'h-3 w-3'}`}
                      style={{ borderColor: colour, background: done ? colour : '#fff' }}
                    />
                  </button>
                )
              })}
            </div>
          ))}
        </div>
      </div>
      <button
        type="button"
        className={navButton}
        onClick={next}
        disabled={stepIndex === circuit.steps.length - 1}
        aria-label="Next step"
      >
        Next ▶
      </button>
    </nav>
  )
}
