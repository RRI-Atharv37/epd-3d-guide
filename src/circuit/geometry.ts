/** Breadboard geometry. All units are millimetres; Y is up. */
import { Box3, CatmullRomCurve3, Vector3 } from 'three'
import { circuit } from '../data/circuit'
import type { Endpoint, Part, Wire } from '../data/schema'
import { parseEndpoint } from './connectivity'

export const PITCH = 2.54
export const BOARD = { width: 82.5, depth: 54.5, height: 8.5 }
export const TOP_Y = BOARD.height

/** Column 30 is on the left (-X), column 1 on the right (+X). */
export const colX = (col: number) => (15.5 - col) * PITCH

/** e to f spans the 7.62 mm centre channel. */
export const ROW_INDEX: Record<string, number> = {
  a: 0,
  b: 1,
  c: 2,
  d: 3,
  e: 4,
  f: 7,
  g: 8,
  h: 9,
  i: 10,
  j: 11,
}
export const rowZ = (row: string) => (ROW_INDEX[row]! - 5.5) * PITCH

export const RAIL_Z: Record<string, number> = {
  'TOP-': rowZ('a') - 6.35,
  'TOP+': rowZ('a') - 6.35 - PITCH,
  'BOT+': rowZ('j') + 6.35,
  'BOT-': rowZ('j') + 6.35 + PITCH,
}

export const railHoleExists = (col: number) => !circuit.board.railGapColumns.includes(col)

export const columns = () => Array.from({ length: circuit.board.columns }, (_, i) => i + 1)

/** Every hole on the board, as endpoint strings. */
export function allHoles(): string[] {
  const { rowsTop, rowsBottom, rails } = circuit.board
  const terminal = columns().flatMap((c) => [...rowsTop, ...rowsBottom].map((r) => `${r}${c}`))
  const rail = rails.flatMap((name) =>
    columns()
      .filter(railHoleExists)
      .map((c) => `${name}:${c}`),
  )
  return [...terminal, ...rail]
}

/** The off-board USB breakout (P1). */
export const POWER_BOARD = {
  x: -62,
  y: 2,
  z: -8,
  width: 20,
  depth: 15,
  thickness: 1.6,
  pinInset: 2,
  pinSpacing: 5.08,
  pinHeight: 5,
}

/** Tip of a header pin on the off-board supply; its wires start here. */
export function powerPinPos(partId: string, pinId: string): Vector3 {
  const pins = circuit.parts.find((p) => p.id === partId)?.pins ?? []
  const index = pins.findIndex((p) => p.id === pinId)
  const b = POWER_BOARD
  return new Vector3(
    b.x + b.width / 2 - b.pinInset,
    b.y + b.thickness / 2 + b.pinHeight,
    b.z + (index - (pins.length - 1) / 2) * b.pinSpacing,
  )
}

/** Position of a hole (on the board surface) or of an off-board pin. */
export function holePos(endpoint: Endpoint): Vector3 {
  const p = parseEndpoint(endpoint)
  if (p?.type === 'hole') return new Vector3(colX(p.col), TOP_Y, rowZ(p.row))
  if (p?.type === 'rail') return new Vector3(colX(p.col), TOP_Y, RAIL_Z[p.rail]!)
  if (p?.type === 'pin') return powerPinPos(p.partId, p.pinId)
  throw new Error(`bad endpoint ${endpoint}`)
}

export const DIP = { length: 19.3, width: 6.35, height: 3.3, standoff: 0.5 }

/** Pins 1 and 8 are diagonally opposite, so their midpoint is the middle of the chip. */
export function dipCenterX(part: Part): number {
  return (holePos(part.placement['1']!).x + holePos(part.placement['8']!).x) / 2
}

/** Bounding box of a chip body, optionally grown by `margin` on all sides. */
export function dipBox(part: Part, margin = 0): Box3 {
  const x = dipCenterX(part)
  return new Box3(
    new Vector3(x - DIP.length / 2, TOP_Y + DIP.standoff, -DIP.width / 2),
    new Vector3(x + DIP.length / 2, TOP_Y + DIP.standoff + DIP.height, DIP.width / 2),
  ).expandByScalar(margin)
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

/** Path of a jumper wire with its apex `apex` mm above the board. */
function arc(from: Vector3, to: Vector3, apex: number): CatmullRomCurve3 {
  const at = (p: Vector3, y: number) => new Vector3(p.x, y, p.z)
  const between = (t: number, y: number) => {
    const p = from.clone().lerp(to, t)
    p.y = y
    return p
  }
  const shoulder = TOP_Y + 1 + (apex - 1) * 0.8
  return new CatmullRomCurve3(
    [
      at(from, from.y - 4),
      at(from, from.y - 1.5),
      at(from, from.y + 1),
      between(0.18, shoulder),
      between(0.5, TOP_Y + apex),
      between(0.82, shoulder),
      at(to, to.y + 1),
      at(to, to.y - 1.5),
      at(to, to.y - 4),
    ],
    false,
    'centripetal',
  )
}

export function wireCurve(wire: Wire): CatmullRomCurve3 {
  const from = holePos(wire.from)
  const to = holePos(wire.to)
  const horizontal = Math.hypot(to.x - from.x, to.z - from.z)
  const apex = clamp(1.5 + 0.12 * horizontal, 2, 9)
  const curve = arc(from, to, apex)
  const chips = circuit.parts.filter((p) => p.kind === 'dip14').map((p) => dipBox(p, 1))
  const hitsChip = curve.getPoints(120).some((pt) => chips.some((box) => box.containsPoint(pt)))
  if (!hitsChip) return curve
  return arc(from, to, Math.max(apex, DIP.standoff + DIP.height + 2))
}

/** Height of each kind of part above the board, used for camera framing. */
const PART_HEIGHT: Record<Part['kind'], number> = {
  'power-5v': 6,
  dip14: 4,
  ldr: 7,
  resistor: 4,
  'slide-switch-spdt': 6,
  'led-5mm': 13,
}

export function partBox(part: Part): Box3 {
  if (part.kind === 'power-5v') {
    const b = POWER_BOARD
    return new Box3(
      new Vector3(b.x - b.width / 2, 0, b.z - b.depth / 2),
      new Vector3(b.x + b.width / 2, b.y + b.pinHeight + 1, b.z + b.depth / 2),
    )
  }
  if (part.kind === 'dip14') {
    const box = dipBox(part)
    for (const hole of Object.values(part.placement)) box.expandByPoint(holePos(hole))
    return box
  }
  const box = new Box3().setFromPoints(Object.values(part.placement).map(holePos))
  box.max.y = TOP_Y + PART_HEIGHT[part.kind]
  return box
}

export function wireBox(wire: Wire): Box3 {
  return new Box3().setFromPoints(
    wireCurve(wire)
      .getPoints(40)
      .map((p) => new Vector3(p.x, Math.max(p.y, TOP_Y), p.z)),
  )
}

export function boardBox(): Box3 {
  return new Box3(
    new Vector3(-BOARD.width / 2, 0, -BOARD.depth / 2),
    new Vector3(BOARD.width / 2, TOP_Y + 4, BOARD.depth / 2),
  )
}
