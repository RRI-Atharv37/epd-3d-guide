import { useMemo } from 'react'
import { Vector3 } from 'three'
import { holePos, TOP_Y } from '../../circuit/geometry'
import type { Part } from '../../data/schema'
import { ItemOutline, useLook } from '../ItemVisual'
import { leadsGeometry } from './leads'

const SIZE = { x: 8.6, y: 3.5, z: 3.6 }
const STANDOFF = 0.5
const TRAVEL = 1.5

export function SlideSwitch({ part, position }: { part: Part; position: 'A' | 'B' }) {
  const { mesh } = useLook()
  const common = holePos(part.placement.COM!)
  const sideA = Math.sign(holePos(part.placement.A!).x - common.x)
  const legs = useMemo(
    () =>
      leadsGeometry(
        part.pins.map((p) => {
          const hole = holePos(part.placement[p.id]!)
          return [
            new Vector3(hole.x, TOP_Y + STANDOFF + 0.2, hole.z),
            new Vector3(hole.x, TOP_Y - 3.5, hole.z),
          ]
        }),
        0.25,
      ),
    [part],
  )
  const top = TOP_Y + STANDOFF + SIZE.y

  return (
    <group>
      <mesh {...mesh('switchBody')} position={[common.x, top - SIZE.y / 2, common.z]}>
        <boxGeometry args={[SIZE.x, SIZE.y, SIZE.z]} />
        <ItemOutline />
      </mesh>
      <mesh
        {...mesh('switchKnob')}
        position={[common.x + (position === 'A' ? sideA : -sideA) * TRAVEL, top + 1, common.z]}
      >
        <boxGeometry args={[1.5, 2, 1.5]} />
        <ItemOutline />
      </mesh>
      <mesh {...mesh('metal')} geometry={legs} />
    </group>
  )
}
