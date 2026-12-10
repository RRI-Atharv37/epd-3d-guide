import { describe, expect, it } from 'vitest'
import raw from '../data/circuit.json'
import { CircuitSchema } from '../src/data/schema'

const data = CircuitSchema.parse(raw)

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
