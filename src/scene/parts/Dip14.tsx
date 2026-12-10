import { Text } from '@react-three/drei'
import { useLayoutEffect, useMemo, useRef } from 'react'
import { BoxGeometry, InstancedMesh, Object3D } from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { colX, DIP, dipCenterX, holePos, TOP_Y } from '../../circuit/geometry'
import type { Part } from '../../data/schema'
import { FONT_URL } from '../font'
import { ItemOutline, useLook } from '../ItemVisual'
import { getMaterial } from '../materials'

const LEG_Y = TOP_Y + DIP.standoff + 1.4
const LEG_BOTTOM = TOP_Y - 3.5

/** One leg for the +Z side: out from the body edge, then down into the hole. */
function legGeometry(reach: number) {
  const out = new BoxGeometry(0.5, 0.25, reach + 0.125)
  out.translate(0, LEG_Y, (reach + 0.125) / 2)
  const down = new BoxGeometry(0.5, LEG_Y - LEG_BOTTOM, 0.25)
  down.translate(0, (LEG_Y + LEG_BOTTOM) / 2, reach)
  return mergeGeometries([out, down])
}

export function Dip14({ part }: { part: Part }) {
  const { mesh, ghost } = useLook()
  const legs = useRef<InstancedMesh>(null)
  const x = dipCenterX(part)
  const top = TOP_Y + DIP.standoff + DIP.height
  const pin1 = holePos(part.placement['1']!)
  const notchColumn = Number(/column (\d+)/.exec(part.notchToward ?? '')?.[1])
  const notchSide = colX(notchColumn) < x ? -1 : 1
  const geometry = useMemo(
    () => legGeometry(Math.abs(holePos(part.placement['1']!).z) - DIP.width / 2),
    [part],
  )

  useLayoutEffect(() => {
    const dummy = new Object3D()
    part.pins.forEach((pin, i) => {
      const hole = holePos(part.placement[pin.id]!)
      const side = Math.sign(hole.z)
      dummy.position.set(hole.x, 0, (side * DIP.width) / 2)
      dummy.rotation.set(0, side > 0 ? 0 : Math.PI, 0)
      dummy.updateMatrix()
      legs.current!.setMatrixAt(i, dummy.matrix)
    })
    legs.current!.instanceMatrix.needsUpdate = true
    legs.current!.computeBoundingSphere()
  }, [part])

  return (
    <group>
      <mesh {...mesh('chip')} position={[x, top - DIP.height / 2, 0]}>
        <boxGeometry args={[DIP.length, DIP.height, DIP.width]} />
        <ItemOutline />
      </mesh>
      {/* half-moon notch at the pin-1 end; the markings never pulse, so they stay readable */}
      <mesh
        material={getMaterial('chipNotch', ghost ? 'ghost' : 'normal')}
        position={[x + (notchSide * DIP.length) / 2, top + 0.02, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
      >
        <circleGeometry args={[1, 24, notchSide < 0 ? -Math.PI / 2 : Math.PI / 2, Math.PI]} />
      </mesh>
      <mesh
        material={getMaterial('chipDot', ghost ? 'ghost' : 'normal')}
        position={[pin1.x, top + 0.02, Math.sign(pin1.z) * 1.9]}
        rotation={[-Math.PI / 2, 0, 0]}
      >
        <circleGeometry args={[0.5, 20]} />
      </mesh>
      <Text
        font={FONT_URL}
        fontSize={1.6}
        color="#D4D4D4"
        fillOpacity={ghost ? 0.15 : 1}
        anchorX="center"
        anchorY="middle"
        position={[x, top + 0.05, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
      >
        {part.label.split(' ')[0]}
      </Text>
      <instancedMesh
        ref={legs}
        args={[geometry, undefined, part.pins.length]}
        {...mesh('metal')}
        castShadow={false}
      />
    </group>
  )
}
