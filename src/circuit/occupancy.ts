/** Which part lead or wire end is in which hole. */
import type { Circuit } from '../data/schema'
import { HOLE_RE, RAIL_RE } from './connectivity'

/** Preferred order for picking a free hole in a strip. */
const TOP_ORDER = ['b', 'c', 'd', 'a', 'e']
const BOTTOM_ORDER = ['g', 'h', 'i', 'f', 'j']

/** Map of hole to occupant: a part pin ("U1.1") or a wire ("W17"). */
export function buildOccupancy(circuit: Circuit): Map<string, string> {
  const map = new Map<string, string>()
  for (const part of circuit.parts) {
    for (const [pin, hole] of Object.entries(part.placement)) map.set(hole, `${part.id}.${pin}`)
  }
  for (const wire of circuit.wires) {
    for (const end of [wire.from, wire.to]) {
      if (HOLE_RE.test(end) || RAIL_RE.test(end)) map.set(end, wire.id)
    }
  }
  return map
}

/** All holes of a node ("strip:25T" or "rail:TOP+"), strips in probing order. */
export function holesInNode(circuit: Circuit, node: string): string[] {
  const strip = /^strip:(\d+)([TB])$/.exec(node)
  if (strip) {
    const order = strip[2] === 'T' ? TOP_ORDER : BOTTOM_ORDER
    return order.map((row) => `${row}${strip[1]}`)
  }
  const rail = /^rail:(.+)$/.exec(node)
  if (rail) {
    const gaps = new Set(circuit.board.railGapColumns)
    return Array.from({ length: circuit.board.columns }, (_, i) => i + 1)
      .filter((c) => !gaps.has(c))
      .map((c) => `${rail[1]}:${c}`)
  }
  return []
}

/** Unoccupied holes of a strip or rail. */
export function freeHoles(
  circuit: Circuit,
  node: string,
  occupancy = buildOccupancy(circuit),
): string[] {
  return holesInNode(circuit, node).filter((hole) => !occupancy.has(hole))
}
