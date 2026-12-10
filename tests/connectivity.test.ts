import { describe, expect, it } from 'vitest'
import raw from '../data/circuit.json'
import { validateCircuit } from '../src/circuit/connectivity'
import { loadCircuit } from '../src/data/circuit'
import { CircuitSchema, type Circuit } from '../src/data/schema'

const data = CircuitSchema.parse(raw)
const mutate = (change: (c: Circuit) => void): Circuit => {
  const copy = structuredClone(data)
  change(copy)
  return copy
}
const wire = (c: Circuit, id: string) => c.wires.find((w) => w.id === id)!
const part = (c: Circuit, id: string) => c.parts.find((p) => p.id === id)!

describe('real circuit data', () => {
  it('passes the schema and the validator', () => {
    const result = validateCircuit(data)
    expect(result.errors).toEqual([])
    expect(result.ok).toBe(true)
    expect(loadCircuit(raw).ok).toBe(true)
  })

  it('derives exactly the reference nets', () => {
    const { derivedNets } = validateCircuit(data)
    const asKey = (pins: string[]) => [...pins].sort().join(',')
    const derived = derivedNets.map((n) => asKey(n.pins)).sort()
    const reference = [...data.nets.map((n) => asKey(n.nodes)), ...data.noConnect].sort()
    expect(derived).toEqual(reference)
    for (const net of data.nets) {
      expect(derivedNets.find((d) => d.netId === net.id)?.pins).toEqual([...net.nodes].sort())
    }
  })
})

describe('mutations are caught', () => {
  const cases: [string, (c: Circuit) => void, RegExp][] = [
    ['(a) W17 moved to i23', (c) => (wire(c, 'W17').from = 'i23'), /reference net not built: \[U1\.2, U2\.1\]/],
    ['(b) R3 pin 2 moved to h7', (c) => (part(c, 'R3').placement['2'] = 'h7'), /reference net not built: \[D1\.A, R3\.2\]/],
    ['(c) W13 deleted', (c) => (c.wires = c.wires.filter((w) => w.id !== 'W13')), /reference net not built: \[.*U2\.9/],
    ['(d) two parts in one hole', (c) => (part(c, 'R2').placement['1'] = 'g25'), /collision at g25: R1\.2 and R2\.1/],
    ['(e) rail column 24', (c) => (wire(c, 'W10').to = 'TOP-:24'), /rail endpoint TOP-:24: no rail hole at column 24/],
  ]

  it.each(cases)('%s', (_name, change, expected) => {
    const result = validateCircuit(mutate(change))
    expect(result.ok).toBe(false)
    expect(result.errors.join('\n')).toMatch(expected)
  })

  it.each(cases)('%s makes the app refuse to load', (_name, change) => {
    expect(loadCircuit(mutate(change)).ok).toBe(false)
  })

  it('rejects unknown fields', () => {
    const result = loadCircuit({ ...structuredClone(raw), surprise: true })
    expect(result.ok).toBe(false)
  })
})
