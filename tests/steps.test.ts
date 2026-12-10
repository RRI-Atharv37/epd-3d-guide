import { describe, expect, it } from 'vitest'
import raw from '../data/circuit.json'
import { checkSection, itemStates, targetEndpoints } from '../src/circuit/stepState'
import { CircuitSchema } from '../src/data/schema'

const data = CircuitSchema.parse(raw)
const index = (id: string) => data.steps.findIndex((s) => s.id === id)
const statesAt = (id: string) => itemStates(data, index(id))
const withState = (id: string, state: string) =>
  Object.entries(statesAt(id)).filter(([, s]) => s === state)

describe('item state', () => {
  it('starts with an empty board', () => {
    expect(withState('S00', 'pending')).toHaveLength(data.parts.length + data.wires.length)
  })

  it('marks earlier items done, this one current, later ones pending', () => {
    const s = statesAt('S21')
    expect(s.W17).toBe('current')
    expect(s.U1).toBe('done')
    expect(s.W16).toBe('done')
    expect(s.R1).toBe('pending')
    expect(withState('S21', 'current')).toHaveLength(1)
  })

  it('has nothing current on info and check steps', () => {
    for (const step of data.steps.filter((s) => s.kind === 'info' || s.kind === 'check')) {
      expect(withState(step.id, 'current'), step.id).toEqual([])
    }
  })

  it('un-places later items when going back', () => {
    expect(statesAt('S32').D1).toBe('current')
    expect(statesAt('S31').D1).toBe('pending')
  })

  it('shows the off-board supply only once its first lead goes in', () => {
    expect(statesAt('S34').P1).toBe('pending')
    expect(statesAt('S35').P1).toBe('done')
  })

  it('has everything done at the last step', () => {
    expect(withState('S39', 'done')).toHaveLength(data.parts.length + data.wires.length)
  })
})

describe('step targets', () => {
  const step = (id: string) => data.steps[index(id)]!

  it('are the holes of the wire or part', () => {
    expect(targetEndpoints(data, step('S21'))).toEqual(['i24', 'i13'])
    expect(targetEndpoints(data, step('S32'))).toEqual(['f6', 'f5'])
    expect(targetEndpoints(data, step('S04'))).toHaveLength(14)
    expect(targetEndpoints(data, step('S00'))).toEqual([])
  })

  it('send check steps to the matching tests', () => {
    expect(checkSection(data, step('S34'))).toBe('continuity')
    expect(checkSection(data, step('S38'))).toBe('function')
  })
})

describe('steps', () => {
  it('have unique, sequential ids', () => {
    expect(data.steps.map((s) => s.id)).toEqual(
      data.steps.map((_, i) => `S${String(i).padStart(2, '0')}`),
    )
  })

  it('all have a phase', () => {
    for (const s of data.steps) expect(s.phase, s.id).toBeTruthy()
  })

  it('install every part and wire exactly once', () => {
    const targets = data.steps.flatMap((s) => (s.target ? [s.target] : []))
    const onBoard = [...data.parts.filter((p) => !p.offBoard), ...data.wires].map((i) => i.id)
    expect([...targets].sort()).toEqual(onBoard.sort())
  })
})
