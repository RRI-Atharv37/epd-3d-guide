import { useMemo } from 'react'
import { Vector3 } from 'three'
import { holePos, TOP_Y } from '../../circuit/geometry'
import type { Part } from '../../data/schema'
import { ItemOutline, useLook } from '../ItemVisual'
import { leadsGeometry } from './leads'

const RADIUS = 2.55
const THICKNESS = 2
const HEIGHT = 5.5

export function Ldr({ part }: { part: Part }) {
  const { mesh } = useLook()
  const leads = useMemo(() => {
    const holes = part.pins.map((p) => holePos(part.placement[p.id]!))
    const middle = holes[0]!.clone().add(holes[1]!).multiplyScalar(0.5)
    return leadsGeometry(
      holes.map((hole) => {
        const under = middle.clone().lerp(hole, 0.5)
        return [
          new Vector3(under.x, TOP_Y + HEIGHT - THICKNESS / 2, under.z),
          new Vector3(hole.x, TOP_Y + 2, hole.z),
          new Vector3(hole.x, TOP_Y - 4, hole.z),
        ]
      }),
      0.25,
    )
  }, [part])
  const [a, b] = part.pins.map((p) => holePos(part.placement[p.id]!)) as [Vector3, Vector3]
  const x = (a.x + b.x) / 2
  const z = (a.z + b.z) / 2

  return (
    <group>
      <mesh {...mesh('ldrBody')} position={[x, TOP_Y + HEIGHT, z]}>
        <cylinderGeometry args={[RADIUS, RADIUS, THICKNESS, 32]} />
        <ItemOutline />
      </mesh>
      <mesh
        {...mesh('ldrFace')}
        castShadow={false}
        position={[x, TOP_Y + HEIGHT + THICKNESS / 2 + 0.02, z]}
        rotation={[-Math.PI / 2, 0, 0]}
      >
        <circleGeometry args={[RADIUS - 0.15, 32]} />
      </mesh>
      <mesh {...mesh('metal')} geometry={leads} />
    </group>
  )
}
