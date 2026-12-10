import { describe, expect, it } from 'vitest'
import { signalPins, simulate, type Light, type SwitchPos } from '../src/circuit/simulate'
import { circuit } from '../src/data/circuit'

const inputs = (t: (typeof circuit.functionTests)[number]) =>
  [t.light.startsWith('bright') ? 'bright' : 'dark', t.switch[0]] as [Light, SwitchPos]

describe('simulation', () => {
  it('gives LED off for T1 and on for T2 to T4', () => {
    expect(circuit.functionTests.map((t) => simulate(circuit, ...inputs(t)).led)).toEqual([
      false,
      true,
      true,
      true,
    ])
  })

  it.each(circuit.functionTests)('$id matches the expected LED and voltages', (t) => {
    const result = simulate(circuit, ...inputs(t))
    expect(result.led ? 'ON' : 'OFF').toBe(t.led)
    for (const [pin, voltage] of Object.entries(t.expect)) {
      const net = circuit.nets.find((n) => n.nodes.includes(pin))!.id as 'SENSE'
      const high = voltage.startsWith('>') || /about [45]/.test(voltage)
      expect(result[net], `${pin} ${voltage}`).toBe(high)
    }
  })

  it('follows LED = NOT(light) OR switch', () => {
    for (const light of ['bright', 'dark'] as const) {
      for (const pos of ['A', 'B'] as const) {
        expect(simulate(circuit, light, pos).led).toBe(light === 'dark' || pos === 'A')
      }
    }
  })

  it('labels the five signal pins', () => {
    expect(signalPins(circuit).map((p) => p.ref)).toEqual(['U1.1', 'U1.2', 'U2.1', 'U2.2', 'U2.3'])
  })
})

describe('troubleshooting data', () => {
  it('only refers to steps that exist', () => {
    const ids = new Set(circuit.steps.map((s) => s.id))
    expect(circuit.troubleshooting.length).toBeGreaterThanOrEqual(6)
    for (const row of circuit.troubleshooting) {
      for (const step of row.steps) expect(ids.has(step), `${row.symptom}: ${step}`).toBe(true)
    }
  })
})
