import { describe, expect, it } from 'vitest'
import {
  allHoles,
  colX,
  dipBox,
  dipCenterX,
  holePos,
  railHoleExists,
  rowZ,
  TOP_Y,
  wireCurve,
} from '../src/circuit/geometry'
import { circuit } from '../src/data/circuit'

const near = (actual: number, expected: number) =>
  expect(Math.abs(actual - expected)).toBeLessThan(1e-9)

describe('board coordinates', () => {
  it('match the specified values', () => {
    near(colX(30), -36.83)
    near(colX(1), 36.83)
    near(rowZ('a'), -13.97)
    near(rowZ('j'), 13.97)
    near(rowZ('f') - rowZ('e'), 7.62)
  })

  it('give a 400-point board', () => {
    expect(allHoles()).toHaveLength(400)
    expect(railHoleExists(24)).toBe(false)
    expect(railHoleExists(23)).toBe(true)
  })

  it('map every endpoint in the data to a finite position', () => {
    const endpoints = [
      ...circuit.parts.flatMap((p) => Object.values(p.placement)),
      ...circuit.wires.flatMap((w) => [w.from, w.to]),
    ]
    for (const e of endpoints) {
      const p = holePos(e)
      expect([p.x, p.y, p.z].every(Number.isFinite), e).toBe(true)
    }
  })

  it('puts board holes on the top surface', () => {
    expect(holePos('f25').y).toBe(TOP_Y)
  })
})

const chips = circuit.parts.filter((p) => p.kind === 'dip14')

describe('chips', () => {
  it.each(chips)('$id sits centred over its own pins', (chip) => {
    const xs = Object.values(chip.placement).map((h) => holePos(h).x)
    near(dipCenterX(chip), (Math.min(...xs) + Math.max(...xs)) / 2)
  })
})

describe('wires', () => {
  it.each(circuit.wires)('$id does not pass through a chip body', (wire) => {
    const samples = wireCurve(wire).getSpacedPoints(400)
    for (const chip of chips) {
      const box = dipBox(chip)
      expect(samples.filter((p) => box.containsPoint(p))).toEqual([])
    }
  })

  it.each(circuit.wires)('$id starts and ends in its holes', (wire) => {
    const curve = wireCurve(wire)
    for (const [t, end] of [
      [0, wire.from],
      [1, wire.to],
    ] as const) {
      const p = curve.getPoint(t)
      const hole = holePos(end)
      near(p.x, hole.x)
      near(p.z, hole.z)
      expect(p.y).toBeLessThan(hole.y)
    }
  })
})
