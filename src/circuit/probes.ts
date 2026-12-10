/**
 * Generates the power-off continuity tests from the circuit data.
 * Every probe goes into a free hole of the strip or rail being tested.
 */
import type { Circuit } from '../data/schema'
import { nodeOf, parseEndpoint, validateCircuit, type DerivedNet } from './connectivity'
import { buildOccupancy, freeHoles } from './occupancy'

export interface ProbeTest {
  id: string
  /** short: the +5 V to ground check; switch: depends on the slider position. */
  kind: 'short' | 'isolation' | 'beep' | 'switch'
  title: string
  /** Hole for the red probe. */
  a: string
  /** Hole for the black probe. */
  b: string
  beep: boolean
  switchPos?: 'A' | 'B'
}

const isRail = (node: string) => node.startsWith('rail:')
const column = (endpointOrNode: string) => Number(/(\d+)[TB]?$/.exec(endpointOrNode)?.[1] ?? 1)

export function continuityTests(circuit: Circuit): ProbeTest[] {
  const derived = validateCircuit(circuit).derivedNets
  const occupancy = buildOccupancy(circuit)
  const net = (id: string): DerivedNet => {
    const found = derived.find((n) => n.netId === id)
    if (!found) throw new Error(`net ${id} not found`)
    return found
  }

  // every breadboard node, in the order the build steps first touch it
  const appearance = new Map<string, number>() // node -> column of the item that introduced it
  for (const step of circuit.steps) {
    const part = circuit.parts.find((p) => p.id === step.target)
    const wire = circuit.wires.find((w) => w.id === step.target)
    const ends = part ? part.pins.flatMap((p) => part.placement[p.id] ?? []) : wire ? [wire.from, wire.to] : []
    for (const end of ends) {
      if (parseEndpoint(end)?.type === 'pin') continue
      const node = nodeOf(circuit, end)
      if (!appearance.has(node)) appearance.set(node, column(end))
    }
  }
  const ordered = (id: string) => {
    const nodes = new Set(net(id).nodes)
    return [...appearance.keys()].filter((n) => nodes.has(n))
  }

  /** A free hole in a strip, or the free rail hole closest to column `near`. */
  const probe = (node: string, near: number): string => {
    const free = freeHoles(circuit, node, occupancy)
    if (isRail(node))
      free.sort((x, y) => Math.abs(column(x) - near) - Math.abs(column(y) - near))
    if (!free[0]) throw new Error(`no free hole to probe on ${node}`)
    return free[0]
  }
  const pair = (from: string, to: string): [string, string] => {
    const nearFrom = isRail(to) ? appearance.get(from)! : column(to)
    const nearTo = isRail(from) ? appearance.get(to)! : column(from)
    return [probe(from, nearFrom), probe(to, nearTo)]
  }
  const label = (node: string) => {
    if (isRail(node)) return `${node.slice(5)} rail`
    return `column ${column(node)} ${node.endsWith('T') ? 'top' : 'bottom'}`
  }

  // --- rails and strips used by the isolation and switch tests ---
  const offBoard = new Set(circuit.parts.filter((p) => p.offBoard).map((p) => p.id))
  const isSupplyEnd = (end: string) => {
    const p = parseEndpoint(end)
    return p?.type === 'pin' && offBoard.has(p.partId)
  }
  const supplyWires = circuit.wires.filter((w) => isSupplyEnd(w.from) || isSupplyEnd(w.to))
  /** The rail a supply lead plugs into, for the given net. */
  const supplyRail = (id: string): string => {
    const nodes = new Set(net(id).nodes)
    for (const w of supplyWires) {
      for (const end of [w.from, w.to]) {
        if (!isSupplyEnd(end) && nodes.has(nodeOf(circuit, end))) return nodeOf(circuit, end)
      }
    }
    return ordered(id).find(isRail)!
  }
  const vcc = supplyRail('VCC')
  const gnd = supplyRail('GND')
  const strip = (id: string) => ordered(id).find((n) => !isRail(n))!

  // --- tests that must NOT beep, the short-circuit check first ---
  const silent = (
    id: string,
    title: string,
    from: string,
    to: string,
    kind: ProbeTest['kind'] = 'isolation',
  ): ProbeTest => {
    const [a, b] =
      isRail(from) && isRail(to) ? [probe(from, 1), probe(to, 1)] : pair(from, to)
    return { id, kind, title, a, b, beep: false }
  }
  const tests: ProbeTest[] = [
    silent('iso-short', 'Short-circuit check: +5 V to ground', vcc, gnd, 'short'),
    ...net('GND')
      .nodes.filter((n) => isRail(n) && n !== gnd)
      .map((rail) => silent(`iso-vcc-${rail.slice(5)}`, `+5 V to the ${label(rail)}`, vcc, rail)),
    silent('iso-sense', 'Light-sensor signal to ground', strip('SENSE'), gnd),
    silent('iso-out', 'LED drive output to ground', strip('OUT'), gnd),
    silent('iso-notout', 'Dark signal to +5 V', strip('NOT_OUT'), vcc),
  ]

  // --- tests that must beep: consecutive nodes of each net ---
  // The supply is not connected yet, so only links made by the other wires count.
  const links = circuit.wires
    .filter((w) => !supplyWires.includes(w))
    .map((w) => [nodeOf(circuit, w.from), nodeOf(circuit, w.to)] as const)
  const connected = (from: string, to: string): boolean => {
    const seen = new Set([from])
    for (const node of seen) {
      for (const [x, y] of links) {
        if (x === node) seen.add(y)
        if (y === node) seen.add(x)
      }
    }
    return seen.has(to)
  }
  for (const reference of circuit.nets) {
    const nodes = ordered(reference.id)
    for (let i = 1; i < nodes.length; i++) {
      const from = nodes[i - 1]!
      const to = nodes[i]!
      if (!connected(from, to)) continue
      const [a, b] = pair(from, to)
      tests.push({
        id: `beep-${reference.id}-${from}-${to}`,
        kind: 'beep',
        title: `${reference.name}: ${label(from)} to ${label(to)}`,
        a,
        b,
        beep: true,
      })
    }
  }

  // --- the switch connects the OR input to +5 V (A) or to ground (B) ---
  const slider = circuit.parts.find((p) => p.kind === 'slide-switch-spdt')!
  const common = derived.find((n) => n.pins.includes(`${slider.id}.COM`))!
  const gatePin = common.pins.find((ref) => !ref.startsWith(`${slider.id}.`))!
  const [chipId = '', pinId = ''] = gatePin.split('.')
  const gateNode = nodeOf(circuit, circuit.parts.find((p) => p.id === chipId)!.placement[pinId]!)
  // probe the far end of the wire that feeds the gate, so the whole path is tested
  const feed = links.find(([x, y]) => x === gateNode || y === gateNode)!
  const switchNode = feed[0] === gateNode ? feed[1] : feed[0]
  for (const [pos, target] of [
    ['A', vcc],
    ['B', gnd],
  ] as const) {
    const [a, b] = pair(switchNode, target)
    tests.push({
      id: `switch-${pos}`,
      kind: 'switch',
      title: `Slider at ${pos}: switch signal to ${pos === 'A' ? '+5 V' : 'ground'}`,
      a,
      b,
      beep: true,
      switchPos: pos,
    })
  }
  return tests
}
