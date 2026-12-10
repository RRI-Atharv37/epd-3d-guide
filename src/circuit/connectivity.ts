/**
 * Netlist validator: a port of tools/verify_circuit.py.
 *
 * Rebuilds electrical connectivity from breadboard geometry (5-hole strips, rails),
 * part placements and wires, then compares it with the reference netlist.
 */
import type { Circuit, Endpoint } from '../data/schema'

export const HOLE_RE = /^([a-j])([0-9]{1,2})$/
export const RAIL_RE = /^(TOP\+|TOP-|BOT\+|BOT-):([0-9]{1,2})$/
export const PIN_RE = /^([A-Z][0-9])\.(.+)$/

export type ParsedEndpoint =
  | { type: 'hole'; row: string; col: number }
  | { type: 'rail'; rail: string; col: number }
  | { type: 'pin'; partId: string; pinId: string }

export function parseEndpoint(endpoint: Endpoint): ParsedEndpoint | null {
  let m = HOLE_RE.exec(endpoint)
  if (m) return { type: 'hole', row: m[1]!, col: Number(m[2]) }
  m = RAIL_RE.exec(endpoint)
  if (m) return { type: 'rail', rail: m[1]!, col: Number(m[2]) }
  m = PIN_RE.exec(endpoint)
  if (m) return { type: 'pin', partId: m[1]!, pinId: m[2]! }
  return null
}

/**
 * The electrical node an endpoint belongs to, before any wires:
 * "strip:25T" (column 25, rows a-e), "rail:TOP+" or "pin:P1.+".
 */
export function nodeOf(data: Circuit, endpoint: Endpoint): string {
  const p = parseEndpoint(endpoint)
  if (p?.type === 'hole') {
    const half = data.board.rowsTop.includes(p.row) ? 'T' : 'B'
    return `strip:${p.col}${half}`
  }
  if (p?.type === 'rail') return `rail:${p.rail}`
  if (p?.type === 'pin') return `pin:${endpoint}`
  return `bad:${endpoint}`
}

export interface DerivedNet {
  /** Id of the matching reference net, or null (no-connect pin or mismatch). */
  netId: string | null
  /** Part pins on this net, e.g. "U1.14". */
  pins: string[]
  /** Breadboard strips and rails on this net, e.g. "strip:25T", "rail:TOP+". */
  nodes: string[]
}

export interface ValidationResult {
  ok: boolean
  errors: string[]
  derivedNets: DerivedNet[]
}

class UnionFind {
  private parent = new Map<string, string>()

  find(x: string): string {
    if (!this.parent.has(x)) this.parent.set(x, x)
    let cur = x
    while (this.parent.get(cur) !== cur) {
      const grand = this.parent.get(this.parent.get(cur)!)!
      this.parent.set(cur, grand)
      cur = grand
    }
    return cur
  }

  union(a: string, b: string): void {
    this.parent.set(this.find(a), this.find(b))
  }

  keys(): string[] {
    return [...this.parent.keys()]
  }
}

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const setKey = (items: Iterable<string>) => [...new Set(items)].sort().join(',')
const list = (items: string[]) => `[${items.join(', ')}]`

export function validateCircuit(data: Circuit): ValidationResult {
  const errors: string[] = []
  const board = data.board
  const gaps = new Set(board.railGapColumns)
  const parts = new Map(data.parts.map((p) => [p.id, p]))
  const wires = new Map(data.wires.map((w) => [w.id, w]))
  const uf = new UnionFind()

  /** nodeOf() plus the range, rail-gap and syntax checks. */
  const checkedNode = (endpoint: string): string => {
    const p = parseEndpoint(endpoint)
    if (p?.type === 'hole') {
      if (p.col < 1 || p.col > board.columns) errors.push(`hole ${endpoint}: column out of range`)
    } else if (p?.type === 'rail') {
      if (gaps.has(p.col) || p.col < 1 || p.col > board.columns)
        errors.push(`rail endpoint ${endpoint}: no rail hole at column ${p.col}`)
    } else if (!(p?.type === 'pin' && parts.has(p.partId))) {
      errors.push(`bad endpoint '${endpoint}'`)
      return `bad:${endpoint}`
    }
    return nodeOf(data, endpoint)
  }

  // ---- occupancy + placement ----
  const occupied = new Map<string, string>()
  const occupy = (spot: string, who: string) => {
    const other = occupied.get(spot)
    if (other !== undefined) errors.push(`collision at ${spot}: ${other} and ${who}`)
    occupied.set(spot, who)
  }

  const allPins = new Set<string>()
  for (const p of data.parts) {
    const pinIds = p.pins.map((q) => q.id)
    for (const pid of pinIds) {
      allPins.add(`${p.id}.${pid}`)
      uf.find(`pin:${p.id}.${pid}`)
    }
    if (p.offBoard) continue
    const placed = Object.keys(p.placement)
    if (setKey(placed) !== setKey(pinIds))
      errors.push(`${p.id}: placement keys ${list(placed.sort())} != pins ${list([...pinIds].sort())}`)
    for (const [pid, hole] of Object.entries(p.placement)) {
      if (!HOLE_RE.test(hole))
        errors.push(`${p.id}.${pid}: part leads must go in terminal holes, got ${hole}`)
      occupy(hole, `${p.id}.${pid}`)
      uf.union(`pin:${p.id}.${pid}`, checkedNode(hole))
    }
  }

  // DIP-14 geometry: pins 1-7 in row f, consecutive descending columns; 8-14 in row e, ascending
  for (const p of data.parts) {
    if (p.kind !== 'dip14') continue
    const c1 = Number((p.placement['1'] ?? '').slice(1))
    for (let n = 1; n <= 14; n++) {
      const expected = n <= 7 ? `f${c1 - (n - 1)}` : `e${c1 - 6 + (n - 8)}`
      const actual = p.placement[String(n)]
      if (actual !== expected)
        errors.push(`${p.id} pin ${n} at ${actual}, DIP geometry says ${expected}`)
    }
  }

  for (const w of data.wires) {
    for (const end of [w.from, w.to]) {
      if (HOLE_RE.test(end) || RAIL_RE.test(end)) occupy(end, w.id)
    }
    uf.union(checkedNode(w.from), checkedNode(w.to))
  }

  // ---- compare with reference netlist ----
  const groups = new Map<string, { pins: string[]; nodes: string[] }>()
  const groupOf = (key: string) => {
    const root = uf.find(key)
    let g = groups.get(root)
    if (!g) groups.set(root, (g = { pins: [], nodes: [] }))
    return g
  }
  for (const pin of allPins) groupOf(`pin:${pin}`).pins.push(pin)
  for (const key of uf.keys()) {
    if (key.startsWith('strip:') || key.startsWith('rail:')) groupOf(key).nodes.push(key)
  }

  const refByKey = new Map(data.nets.map((n) => [setKey(n.nodes), n]))
  const noConnect = new Set(data.noConnect)
  const listed = new Set([...data.nets.flatMap((n) => n.nodes), ...noConnect])
  const missing = [...allPins].filter((p) => !listed.has(p)).sort()
  const unknown = [...listed].filter((p) => !allPins.has(p)).sort()
  if (missing.length || unknown.length)
    errors.push(`pins missing from netlist: ${list(missing)}; unknown: ${list(unknown)}`)

  const pinGroups = [...groups.values()].filter((g) => g.pins.length > 0)
  const expected = new Map<string, string[]>()
  for (const n of data.nets) expected.set(setKey(n.nodes), n.nodes)
  for (const p of noConnect) expected.set(p, [p])
  const derivedKeys = new Set(pinGroups.map((g) => setKey(g.pins)))
  for (const g of pinGroups) {
    if (!expected.has(setKey(g.pins)))
      errors.push(`built circuit has net not in reference: ${list([...g.pins].sort())}`)
  }
  for (const [key, nodes] of expected) {
    if (!derivedKeys.has(key)) errors.push(`reference net not built: ${list([...nodes].sort())}`)
  }

  // a no-connect pin must sit on a strip with nothing else in it (no stray wire)
  const stripUsers = new Map<string, string[]>()
  for (const [spot, who] of occupied) {
    if (!HOLE_RE.test(spot)) continue
    const node = nodeOf(data, spot)
    stripUsers.set(node, [...(stripUsers.get(node) ?? []), who])
  }
  for (const p of noConnect) {
    const [partId = '', pinId = ''] = p.split('.')
    const hole = parts.get(partId)?.placement[pinId]
    const users = hole ? (stripUsers.get(nodeOf(data, hole)) ?? []) : []
    if (users.length !== 1 || users[0] !== p)
      errors.push(`no-connect pin ${p} shares its strip with ${list(users)}`)
  }

  // ---- steps ----
  const installed: string[] = []
  for (const s of data.steps) {
    if (s.kind !== 'part' && s.kind !== 'wire') continue
    const t = s.target ?? ''
    installed.push(t)
    const part = s.kind === 'part' ? parts.get(t) : undefined
    const wire = s.kind === 'wire' ? wires.get(t) : undefined
    let holes: string[]
    if (part) {
      // chips are described by their row ranges
      holes =
        part.kind === 'dip14'
          ? ['1', '7', '8', '14'].map((n) => part.placement[n] ?? '')
          : Object.values(part.placement)
    } else if (wire) {
      holes = [wire.from, wire.to]
    } else {
      errors.push(`step ${s.id} targets unknown ${s.kind} ${t}`)
      continue
    }
    for (const h of holes) {
      const rail = RAIL_RE.exec(h)
      let needle: string
      if (rail) needle = `${rail[1]} rail at column ${rail[2]}`
      else if (HOLE_RE.test(h)) needle = h
      else continue // off-board pin
      if (!new RegExp(`(?<![A-Za-z0-9])${escapeRegExp(needle)}(?![0-9])`).test(s.instruction))
        errors.push(`step ${s.id} (${t}) text does not name '${needle}'`)
    }
  }
  for (const item of [...parts.keys(), ...wires.keys()]) {
    const count = installed.filter((t) => t === item).length
    if (count !== 1 && !parts.get(item)?.offBoard)
      errors.push(`${item} appears ${count} times in steps`)
  }

  // the supply leads are the last two installs, ground first
  const groundPins = new Set(data.nets.find((n) => n.id === 'GND')?.nodes ?? [])
  const supplyPins = new Set(
    data.parts
      .filter((p) => p.kind === 'power-5v')
      .flatMap((p) => p.pins.map((q) => `${p.id}.${q.id}`)),
  )
  const leads = data.wires.filter((w) => supplyPins.has(w.from) || supplyPins.has(w.to))
  const isGroundLead = (w: (typeof leads)[number]) => groundPins.has(w.from) || groundPins.has(w.to)
  const ordered = [...leads].sort((a, b) => Number(isGroundLead(b)) - Number(isGroundLead(a)))
  const lastTwo = installed.slice(-2)
  if (leads.length !== 2 || lastTwo[0] !== ordered[0]?.id || lastTwo[1] !== ordered[1]?.id)
    errors.push(
      `supply leads must be the last two installs, ground (${ordered[0]?.id ?? 'missing'}) first`,
    )

  const derivedNets: DerivedNet[] = pinGroups.map((g) => ({
    netId: refByKey.get(setKey(g.pins))?.id ?? null,
    pins: [...g.pins].sort(),
    nodes: [...g.nodes].sort(),
  }))

  return { ok: errors.length === 0, errors, derivedNets }
}
