/** Human-readable names for holes, pins and nets, all built from the data. */
import { circuit, derivedNets } from '../data/circuit'
import type { Part, Wire } from '../data/schema'
import { nodeOf, parseEndpoint } from './connectivity'
import { buildOccupancy } from './occupancy'

export const occupancy = buildOccupancy(circuit)

export const findPart = (id: string) => circuit.parts.find((p) => p.id === id)
export const findWire = (id: string) => circuit.wires.find((w) => w.id === id)
export const findNet = (id: string | null | undefined) => circuit.nets.find((n) => n.id === id)

export const netIdOfNode = (node: string) =>
  derivedNets.find((n) => n.nodes.includes(node))?.netId ?? null
export const netIdOfPin = (ref: string) =>
  derivedNets.find((n) => n.pins.includes(ref))?.netId ?? null

export function netIdOfEndpoint(endpoint: string): string | null {
  return parseEndpoint(endpoint)?.type === 'pin'
    ? netIdOfPin(endpoint)
    : netIdOfNode(nodeOf(circuit, endpoint))
}

/** "+5 V", "Ground", ... or "not connected". */
export const netName = (netId: string | null) => findNet(netId)?.name ?? 'not connected'

export function splitRef(ref: string): { part: Part; pinId: string; name: string } {
  const parsed = parseEndpoint(ref)
  if (parsed?.type !== 'pin') throw new Error(`not a pin: ${ref}`)
  const part = findPart(parsed.partId)!
  const name = part.pins.find((p) => p.id === parsed.pinId)?.name ?? parsed.pinId
  return { part, pinId: parsed.pinId, name }
}

/** "U1 pin 1 (1A)"; names that already contain brackets are set off with a dot. */
export function pinText(ref: string): string {
  const { part, pinId, name } = splitRef(ref)
  return name.includes('(') ? `${part.id} pin ${pinId} · ${name}` : `${part.id} pin ${pinId} (${name})`
}

/** Short name of an off-board pin, e.g. "VBUS". */
const supplyPinName = (ref: string) => splitRef(ref).name.split(' ')[0]!

/** "f25", "TOP+ rail · col 25" or "P1 VBUS". */
export function endpointName(endpoint: string): string {
  const p = parseEndpoint(endpoint)
  if (p?.type === 'rail') return `${p.rail} rail · col ${p.col}`
  if (p?.type === 'pin') return `${p.partId} ${supplyPinName(endpoint)}`
  return endpoint
}

/** Part pins plugged into a strip. */
export function pinsOnNode(node: string): string[] {
  return circuit.parts.flatMap((part) =>
    Object.entries(part.placement)
      .filter(([, hole]) => nodeOf(circuit, hole) === node)
      .map(([pin]) => `${part.id}.${pin}`),
  )
}

/** Label shown next to a ringed hole, e.g. "f25 · U1 pin 1 (1A)". */
export function holeLabel(endpoint: string): string {
  const p = parseEndpoint(endpoint)
  if (p?.type === 'rail') {
    const net = findNet(netIdOfEndpoint(endpoint))
    return `${p.rail} rail${net ? ` (${net.name})` : ''} · col ${p.col}`
  }
  if (p?.type === 'pin') return endpointName(endpoint)
  const occupant = occupancy.get(endpoint)
  if (occupant?.includes('.')) return `${endpoint} · ${pinText(occupant)}`
  const [neighbour] = pinsOnNode(nodeOf(circuit, endpoint))
  return neighbour ? `${endpoint} · strip of ${pinText(neighbour)}` : endpoint
}

export const colourWord = (wire: Wire) => wire.color[0]!.toUpperCase() + wire.color.slice(1)
export const jumperName = (wire: Wire) => `${colourWord(wire)} jumper`

/** What else is electrically on the same strip or rail as this wire end or part lead. */
export function sharedWith(endpoint: string, selfId: string): string {
  const p = parseEndpoint(endpoint)
  if (p?.type === 'pin') return 'supply pin'
  if (p?.type === 'rail') return `the whole ${p.rail} rail is one connection`
  const node = nodeOf(circuit, endpoint)
  const pins = pinsOnNode(node).filter((ref) => !ref.startsWith(`${selfId}.`))
  const wires = circuit.wires.filter(
    (w) => w.id !== selfId && [w.from, w.to].some((e) => nodeOf(circuit, e) === node),
  )
  const others = [
    ...pins.map(pinText),
    ...wires.map((w) => `${w.color} jumper ${w.id}`),
  ]
  return others.length ? `same strip as ${others.join(', ')}` : 'nothing else on this strip'
}

/** Occupant of a hole as "U2 pin 3 · 1Y · OUT" or "Yellow jumper W17 · NOT_OUT". */
export function occupantText(endpoint: string): string {
  const occupant = occupancy.get(endpoint)
  if (!occupant) return 'empty'
  const net = netIdOfEndpoint(endpoint)
  if (occupant.includes('.')) {
    const { part, pinId, name } = splitRef(occupant)
    return [`${part.id} pin ${pinId}`, name, net].filter(Boolean).join(' · ')
  }
  const wire = findWire(occupant)!
  return [`${jumperName(wire)} ${wire.id}`, net].filter(Boolean).join(' · ')
}
