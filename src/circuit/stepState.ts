/** Which parts and wires are on the board at a given step. */
import type { Circuit, Step } from '../data/schema'

export type ItemState = 'done' | 'current' | 'pending'

/**
 * An item is done if its step is before `stepIndex`, current if it is that step,
 * otherwise pending. Info and check steps install nothing, so nothing is current.
 * The off-board supply has no step of its own: it appears with its first lead.
 */
export function itemStates(circuit: Circuit, stepIndex: number): Record<string, ItemState> {
  const states: Record<string, ItemState> = {}
  for (const item of [...circuit.parts, ...circuit.wires]) states[item.id] = 'pending'
  circuit.steps.forEach((step, i) => {
    if (!step.target) return
    states[step.target] = i < stepIndex ? 'done' : i === stepIndex ? 'current' : 'pending'
  })
  for (const part of circuit.parts) {
    if (!part.offBoard) continue
    const connected = circuit.wires.some(
      (w) =>
        (w.from.startsWith(`${part.id}.`) || w.to.startsWith(`${part.id}.`)) &&
        states[w.id] !== 'pending',
    )
    states[part.id] = connected ? 'done' : 'pending'
  }
  return states
}

/** The holes (or off-board pins) that a step puts something into. */
export function targetEndpoints(circuit: Circuit, step: Step): string[] {
  if (step.kind === 'wire') {
    const wire = circuit.wires.find((w) => w.id === step.target)
    return wire ? [wire.from, wire.to] : []
  }
  if (step.kind === 'part') {
    const part = circuit.parts.find((p) => p.id === step.target)
    return part ? part.pins.flatMap((pin) => part.placement[pin.id] ?? []) : []
  }
  return []
}

/** Which part of the Check tab a check step refers to. */
export function checkSection(circuit: Circuit, step: Step): 'continuity' | 'function' {
  const index = circuit.steps.indexOf(step)
  const powered = circuit.steps.findIndex((s) =>
    circuit.wires.some((w) => w.id === s.target && w.from.includes('.')),
  )
  return index > powered ? 'function' : 'continuity'
}
