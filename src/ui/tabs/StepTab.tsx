import type { ReactNode } from 'react'
import {
  endpointName,
  findPart,
  findWire,
  jumperName,
  netIdOfEndpoint,
  sharedWith,
} from '../../circuit/describe'
import { checkSection } from '../../circuit/stepState'
import { circuit } from '../../data/circuit'
import type { Part, Step, Wire } from '../../data/schema'
import { WIRE_HEX } from '../../scene/materials'
import { useStep, useStore } from '../../state/store'
import { NetBadge } from '../badges'
import { PHASE_INFO } from '../phases'

const cell = 'border-t border-slate-200 py-2 pr-2 align-top'

function WireTable({ wire }: { wire: Wire }) {
  return (
    <>
      <p className="mb-1 flex items-center gap-2 text-sm font-semibold">
        <span
          aria-hidden
          className="inline-block h-3 w-8 rounded-full border border-slate-400"
          style={{ background: WIRE_HEX[wire.color] }}
        />
        {jumperName(wire)} {wire.id}
      </p>
      <table className="w-full text-sm">
        <tbody>
          {(
            [
              ['From', wire.from],
              ['To', wire.to],
            ] as const
          ).map(([label, end]) => (
            <tr key={label}>
              <th scope="row" className={`${cell} w-12 text-left font-semibold`}>
                {label}
              </th>
              <td className={cell}>
                <span className="font-mono font-bold">{endpointName(end)}</span>
                <span className="block text-xs text-slate-600">{sharedWith(end, wire.id)}</span>
              </td>
              <td className={`${cell} text-right`}>
                <NetBadge netId={netIdOfEndpoint(end)} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  )
}

function PartTable({ part }: { part: Part }) {
  return (
    <table className="w-full text-sm">
      <thead>
        <tr className="text-left text-xs text-slate-600">
          <th className="pb-1 font-semibold">Pin</th>
          <th className="pb-1 font-semibold">Hole</th>
          <th className="pb-1 text-right font-semibold">Net</th>
        </tr>
      </thead>
      <tbody>
        {part.pins.map((pin) => {
          const hole = part.placement[pin.id]!
          const net = netIdOfEndpoint(hole)
          return (
            <tr key={pin.id}>
              <th scope="row" className={`${cell} text-left font-normal`}>
                {part.kind === 'dip14' ? `${pin.id} · ${pin.name}` : pin.name}
              </th>
              <td className={`${cell} font-mono font-bold`}>{hole}</td>
              <td className={`${cell} text-right`}>
                <NetBadge netId={net} />
              </td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}

/** The things people most often get backwards. */
function Polarity({ part }: { part: Part }) {
  let content: ReactNode = null
  if (part.kind === 'dip14') {
    content = (
      <>
        <strong>Which way round:</strong> the notch points toward {part.notchToward}. Pin 1 (the
        corner with the dot) goes in <strong>{part.placement['1']}</strong>.
      </>
    )
  } else if (part.kind === 'led-5mm') {
    content = (
      <>
        <strong>Polarity matters:</strong> LONG leg (anode, +) into{' '}
        <strong>{part.placement.A}</strong>. Short leg on the flat side of the rim (cathode, −) into{' '}
        <strong>{part.placement.K}</strong>.
      </>
    )
  } else if (part.kind === 'slide-switch-spdt') {
    content = (
      <>
        <strong>Which side is ON:</strong> {part.positions?.towardA}
        <span className="mt-1 block">{part.positions?.towardB}</span>
      </>
    )
  }
  if (!content) return null
  return (
    <div role="note" className="mt-3 rounded-lg border border-amber-400 bg-amber-50 p-3 text-sm text-amber-950">
      {content}
    </div>
  )
}

function WhereItGoes({ step }: { step: Step }) {
  const part = step.kind === 'part' ? findPart(step.target!) : undefined
  const wire = step.kind === 'wire' ? findWire(step.target!) : undefined
  if (!part && !wire) return null
  return (
    <section className="mt-4" aria-label="Where it goes">
      <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-600">Where it goes</h3>
      {wire && <WireTable wire={wire} />}
      {part && <PartTable part={part} />}
      {part && <Polarity part={part} />}
    </section>
  )
}

export function StepTab() {
  const step = useStep()
  const index = useStore((s) => s.stepIndex)
  const done = useStore((s) => !!s.completed[step.id])
  const { next, toggleDone, openCheck } = useStore.getState()
  const phase = PHASE_INFO[step.phase]
  const last = index === circuit.steps.length - 1

  return (
    <article data-testid="step-tab">
      <div className="flex items-center justify-between gap-2">
        <span
          className="rounded-full px-3 py-0.5 text-xs font-semibold text-white"
          style={{ background: phase.colour }}
        >
          {phase.label}
        </span>
        <label className="flex items-center gap-1.5 text-sm text-slate-600">
          <input
            type="checkbox"
            checked={done}
            onChange={() => toggleDone(step.id)}
            className="h-4 w-4 accent-emerald-600"
          />
          Done
        </label>
      </div>
      <p className="mt-3 text-sm text-slate-600">
        Step {index + 1} of {circuit.steps.length} · {step.id}
      </p>
      <h2 className="text-2xl font-bold leading-tight">{step.title}</h2>
      <p className="mt-3 text-lg font-bold leading-snug" data-testid="instruction">
        {step.instruction}
      </p>
      <p className="mt-2 text-slate-700">{step.detail}</p>
      {step.kind === 'check' && (
        <button
          type="button"
          onClick={() => openCheck(checkSection(circuit, step))}
          aria-label={`Open the ${checkSection(circuit, step) === 'function' ? 'function tests' : 'continuity tests'} in the Check tab`}
          className="mt-3 text-sm font-semibold text-blue-700 underline"
        >
          Open the {checkSection(circuit, step) === 'function' ? 'function tests' : 'continuity tests'}{' '}
          in the Check tab →
        </button>
      )}
      <WhereItGoes step={step} />
      <button
        type="button"
        onClick={next}
        disabled={last && done}
        aria-label={last ? 'Mark this step done' : 'Mark this step done and go to the next'}
        className="mt-5 w-full rounded-lg bg-emerald-700 px-4 py-3 font-bold text-white hover:bg-emerald-800 disabled:opacity-50"
      >
        {last ? '✓ Mark done' : '✓ Mark done & next'}
      </button>
    </article>
  )
}
