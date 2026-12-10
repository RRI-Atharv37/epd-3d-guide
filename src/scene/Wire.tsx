import { useMemo, type Ref } from 'react'
import { CatmullRomCurve3, CylinderGeometry, TubeGeometry } from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { holePos, wireCurve } from '../circuit/geometry'
import type { Wire as WireData } from '../data/schema'
import { ItemOutline, useLook } from './ItemVisual'

const RADIUS = 0.35
export const TUBE_SEGMENTS = 80
export const TUBE_SIDES = 8
/** The insulation stops this far above each end, so the bare metal pin shows. */
const BARE = 1.1

function build(wire: WireData) {
  const curve = wireCurve(wire)
  const from = holePos(wire.from)
  const to = holePos(wire.to)
  const samples = curve.getSpacedPoints(300)
  const first = samples.findIndex((p) => p.y >= from.y + BARE - 0.15)
  let last = samples.length - 1
  while (last > first && samples[last]!.y < to.y + BARE - 0.15) last--
  const insulation = new CatmullRomCurve3(samples.slice(first, last + 1), false, 'centripetal')
  const tube = new TubeGeometry(insulation, TUBE_SEGMENTS, RADIUS, TUBE_SIDES)
  const pins = mergeGeometries(
    [from, to].map((end) =>
      // 4 mm long: 2.8 mm into the hole, 1.2 mm showing
      new CylinderGeometry(0.3, 0.3, 4, 10).translate(end.x, end.y - 0.8, end.z),
    ),
  )
  return { tube, pins }
}

export function Wire({ wire, tubeRef }: { wire: WireData; tubeRef?: Ref<TubeGeometry> }) {
  const { mesh } = useLook()
  const { tube, pins } = useMemo(() => build(wire), [wire])

  return (
    <group>
      <mesh {...mesh(`wire-${wire.color}`)}>
        <primitive object={tube} attach="geometry" ref={tubeRef} />
        {/* angle 0 keeps the outline on the same geometry, so it grows with the wire */}
        <ItemOutline angle={0} />
      </mesh>
      <mesh {...mesh('metal')} geometry={pins} castShadow={false} />
    </group>
  )
}
