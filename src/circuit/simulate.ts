/**
 * A tiny logic evaluator that walks the nets:
 * the sensor net is high in bright light, the switch passes +5 V or ground to its
 * common pin, and each chip gate drives its output net.
 */
import type { Circuit } from '../data/schema'

export type Light = 'bright' | 'dark'
export type SwitchPos = 'A' | 'B'

export interface SimResult {
  SENSE: boolean
  NOT_OUT: boolean
  SW: boolean
  OUT: boolean
  led: boolean
}

const GATES: Record<string, { inputs: string[]; apply: (v: boolean[]) => boolean }> = {
  '74HC04': { inputs: ['A'], apply: ([a]) => !a },
  '74HC32': { inputs: ['A', 'B'], apply: ([a, b]) => !!(a || b) },
}

export function simulate(circuit: Circuit, light: Light, switchPos: SwitchPos): SimResult {
  const netOf = (ref: string) => circuit.nets.find((n) => n.nodes.includes(ref))?.id
  const part = (kind: string) => circuit.parts.find((p) => p.kind === kind)!
  const values: Record<string, boolean> = { VCC: true, GND: false }

  // light sensor: the LDR's lead that is not on +5 V is high when it is bright
  const ldr = part('ldr')
  const sense = ldr.pins.map((p) => netOf(`${ldr.id}.${p.id}`)!).find((n) => n !== 'VCC')!
  values[sense] = light === 'bright'

  // switch: the common pin takes the level of the side the slider is on
  const slider = part('slide-switch-spdt')
  values[netOf(`${slider.id}.COM`)!] = values[netOf(`${slider.id}.${switchPos}`)!]!

  // gates, repeated until every output that can be known is known
  const chips = circuit.parts.filter((p) => p.kind === 'dip14')
  for (let pass = 0; pass < chips.length; pass++) {
    for (const chip of chips) {
      const gate = GATES[chip.value]
      if (!gate) continue
      for (const out of chip.pins.filter((p) => /^\dY$/.test(p.name))) {
        const net = netOf(`${chip.id}.${out.id}`)
        if (!net) continue // unused output
        const inputs = gate.inputs.map((letter) => {
          const pin = chip.pins.find((p) => p.name === `${out.name[0]}${letter}`)!
          return values[netOf(`${chip.id}.${pin.id}`)!]
        })
        if (inputs.every((v) => v !== undefined)) values[net] = gate.apply(inputs as boolean[])
      }
    }
  }

  // the LED lights when the resistor feeding its anode is driven high
  const led = part('led-5mm')
  const anode = netOf(`${led.id}.A`)
  const resistor = circuit.parts.find(
    (p) => p.kind === 'resistor' && p.pins.some((q) => netOf(`${p.id}.${q.id}`) === anode),
  )!
  const drive = resistor.pins
    .map((q) => netOf(`${resistor.id}.${q.id}`)!)
    .find((n) => n !== anode)!

  return {
    SENSE: values.SENSE!,
    NOT_OUT: values.NOT_OUT!,
    SW: values.SW!,
    OUT: values.OUT!,
    led: !!values[drive] && netOf(`${led.id}.K`) === 'GND',
  }
}

/** Chip pins that carry a changing signal (not supply, ground or unused). */
export function signalPins(circuit: Circuit): { ref: string; netId: string }[] {
  return circuit.parts
    .filter((p) => p.kind === 'dip14')
    .flatMap((chip) =>
      chip.pins.flatMap((pin) => {
        const ref = `${chip.id}.${pin.id}`
        const net = circuit.nets.find((n) => n.nodes.includes(ref))
        return net && net.id !== 'VCC' && net.id !== 'GND' ? [{ ref, netId: net.id }] : []
      }),
    )
}
