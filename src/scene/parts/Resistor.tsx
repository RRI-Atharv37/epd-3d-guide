import { useMemo } from 'react'
import { Vector3 } from 'three'
import { holePos, TOP_Y } from '../../circuit/geometry'
import type { Part } from '../../data/schema'
import { ItemOutline, useLook } from '../ItemVisual'
import { leadsGeometry } from './leads'

const LENGTH = 6.3
const RADIUS = 1.2
const HEIGHT = 2
/** Band centres, measured from the pin-1 end of the body. */
const BAND_OFFSETS = [1.4, 2.35, 3.3, 4.7]

export function Resistor({ part }: { part: Part }) {
  const { mesh } = useLook()
  const [a, b] = part.pins.map((p) => holePos(part.placement[p.id]!)) as [Vector3, Vector3]
  const middle = a.clone().add(b).multiplyScalar(0.5)
  const half = a.distanceTo(b) / 2
  // local +X runs from pin 1 to pin 2
  const angle = Math.atan2(-(b.z - a.z), b.x - a.x)
  const leads = useMemo(
    () =>
      leadsGeometry(
        [-1, 1].map((s) => [
          new Vector3((s * LENGTH) / 2 - s * 0.3, 0, 0),
          new Vector3(s * half, 0, 0),
          new Vector3(s * half, -HEIGHT - 4, 0),
        ]),
        0.3,
      ),
    [half],
  )

  return (
    <group position={[middle.x, TOP_Y + HEIGHT, middle.z]} rotation={[0, angle, 0]}>
      <mesh {...mesh('resistorBody')} rotation={[0, 0, Math.PI / 2]}>
        <capsuleGeometry args={[RADIUS, LENGTH - 2 * RADIUS, 6, 20]} />
        <ItemOutline />
      </mesh>
      {part.bands?.map((colour, i) => (
        <mesh
          key={i}
          {...mesh(`band-${colour}`)}
          castShadow={false}
          position={[-LENGTH / 2 + BAND_OFFSETS[i]!, 0, 0]}
          rotation={[0, 0, Math.PI / 2]}
        >
          <cylinderGeometry args={[RADIUS + 0.025, RADIUS + 0.025, 0.5, 20, 1, true]} />
        </mesh>
      ))}
      <mesh {...mesh('metal')} geometry={leads} />
    </group>
  )
}
