import { describe, expect, it } from 'vitest'
import { nodeOf, validateCircuit } from '../src/circuit/connectivity'
import { buildOccupancy, freeHoles } from '../src/circuit/occupancy'
import { continuityTests } from '../src/circuit/probes'
import { circuit } from '../src/data/circuit'

const tests = continuityTests(circuit)
const occupancy = buildOccupancy(circuit)
const { derivedNets } = validateCircuit(circuit)
const netOfHole = (hole: string) =>
  derivedNets.find((n) => n.nodes.includes(nodeOf(circuit, hole)))
const of = (kind: string) => tests.filter((t) => t.kind === kind)

describe('occupancy', () => {
  it('maps holes to their occupant', () => {
    expect(occupancy.get('f25')).toBe('U1.1')
    expect(occupancy.get('i24')).toBe('W17')
    expect(occupancy.get('TOP-:23')).toBe('W10')
  })

  it('lists free holes in probing order', () => {
    expect(freeHoles(circuit, 'strip:25B')).toEqual(['h25', 'j25'])
    expect(freeHoles(circuit, 'strip:15T')).toEqual(['b15', 'd15', 'a15'])
    expect(freeHoles(circuit, 'rail:TOP+')).not.toContain('TOP+:25')
  })
})

describe('continuity tests', () => {
  it('start with the short-circuit check', () => {
    expect(tests[0]).toMatchObject({ kind: 'short', beep: false })
    expect([tests[0]!.a, tests[0]!.b].map((h) => h.split(':')[0])).toEqual(['TOP+', 'BOT-'])
  })

  it('only probe empty holes', () => {
    for (const t of tests) {
      expect(occupancy.has(t.a), `${t.id} ${t.a}`).toBe(false)
      expect(occupancy.has(t.b), `${t.id} ${t.b}`).toBe(false)
    }
  })

  it('have unique ids', () => {
    expect(new Set(tests.map((t) => t.id)).size).toBe(tests.length)
  })

  it('expect a beep only between holes of the same net', () => {
    expect(of('beep').length).toBeGreaterThan(10)
    for (const t of of('beep')) {
      expect(t.beep).toBe(true)
      expect(netOfHole(t.a), t.id).toBeDefined()
      expect(netOfHole(t.a), t.id).toBe(netOfHole(t.b))
    }
  })

  it('expect silence only between different nets', () => {
    const silent = [...of('short'), ...of('isolation')]
    expect(silent).toHaveLength(5)
    for (const t of silent) {
      expect(t.beep).toBe(false)
      expect(netOfHole(t.a)?.netId, t.id).not.toBe(netOfHole(t.b)?.netId)
    }
  })

  it('check the ground bridge between the two minus rails', () => {
    const rails = of('beep').map((t) => [t.a.split(':')[0], t.b.split(':')[0]].sort().join(' '))
    expect(rails).toContain('BOT- TOP-')
  })

  it('check both switch positions from the lower switch strip', () => {
    const [a, b] = of('switch')
    expect(a).toMatchObject({ switchPos: 'A', beep: true })
    expect(b).toMatchObject({ switchPos: 'B', beep: true })
    expect(nodeOf(circuit, a!.a)).toBe(nodeOf(circuit, 'h15'))
    expect(a!.b.startsWith('TOP+')).toBe(true)
    expect(nodeOf(circuit, b!.a)).toBe(nodeOf(circuit, 'h15'))
    expect(b!.b.startsWith('BOT-')).toBe(true)
  })
})
