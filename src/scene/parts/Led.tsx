import { useMemo } from 'react'
import { ExtrudeGeometry, Shape, Vector3 } from 'three'
import { holePos, TOP_Y } from '../../circuit/geometry'
import type { Part } from '../../data/schema'
import { ItemOutline, useLook } from '../ItemVisual'
import { getMaterial } from '../materials'
import { leadsGeometry } from './leads'

const FLANGE_RADIUS = 2.9
/** Distance from the axis to the flat on the cathode side of the rim. */
const FLAT_AT = 2.45
const FLANGE_Y = 3
const BODY_HEIGHT = 5.8
const BODY_RADIUS = 2.5

/** The rim, with a flat cut on its local +X side. */
function flangeGeometry() {
  const half = Math.acos(FLAT_AT / FLANGE_RADIUS)
  const shape = new Shape()
  shape.absarc(0, 0, FLANGE_RADIUS, half, Math.PI * 2 - half, false)
  shape.closePath()
  const geometry = new ExtrudeGeometry(shape, { depth: 1, bevelEnabled: false, curveSegments: 32 })
  geometry.rotateX(-Math.PI / 2)
  return geometry
}

const flange = flangeGeometry()

export function Led({ part }: { part: Part }) {
  const { mesh, look } = useLook()
  const anode = holePos(part.placement.A!)
  const cathode = holePos(part.placement.K!)
  const middle = anode.clone().add(cathode).multiplyScalar(0.5)
  const half = anode.distanceTo(cathode) / 2
  // local +X points at the cathode
  const angle = Math.atan2(-(cathode.z - anode.z), cathode.x - anode.x)
  const leads = useMemo(
    () =>
      leadsGeometry(
        [
          // cathode: short and straight
          [new Vector3(half, FLANGE_Y + 0.2, 0), new Vector3(half, -4, 0)],
          // anode: the longer leg, drawn with a kink
          [
            new Vector3(-half, FLANGE_Y + 0.2, 0),
            new Vector3(-half, 2.2, 0),
            new Vector3(-half - 1, 1.4, 0),
            new Vector3(-half, 0.6, 0),
            new Vector3(-half, -4, 0),
          ],
        ],
        0.3,
      ),
    [half],
  )
  const glass = { ...mesh('led'), castShadow: look !== 'ghost' && look !== 'lit' }

  return (
    <group position={[middle.x, TOP_Y, middle.z]} rotation={[0, angle, 0]}>
      <mesh {...glass} geometry={flange} position={[0, FLANGE_Y, 0]}>
        <ItemOutline />
      </mesh>
      <mesh {...glass} position={[0, FLANGE_Y + 1 + BODY_HEIGHT / 2, 0]}>
        <cylinderGeometry args={[BODY_RADIUS, BODY_RADIUS, BODY_HEIGHT, 32, 1, true]} />
        <ItemOutline />
      </mesh>
      <mesh {...glass} position={[0, FLANGE_Y + 1 + BODY_HEIGHT, 0]}>
        <sphereGeometry args={[BODY_RADIUS, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <ItemOutline />
      </mesh>
      {/* the legs never glow */}
      <mesh
        {...(look === 'lit' ? { material: getMaterial('metal'), castShadow: true } : mesh('metal'))}
        geometry={leads}
      />
      {look === 'lit' && (
        <pointLight color="#FF3322" intensity={120} distance={40} position={[0, 12, 0]} />
      )}
    </group>
  )
}
