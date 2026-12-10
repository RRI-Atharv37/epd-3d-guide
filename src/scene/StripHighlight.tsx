/**
 * Tints every hole of a 5-hole strip or rail line, to show that it is one node.
 * Used for the current step's holes and for highlighting a whole net.
 */
import { useLayoutEffect, useMemo, useRef } from 'react'
import { InstancedMesh, Object3D } from 'three'
import { nodeOf } from '../circuit/connectivity'
import { holePos } from '../circuit/geometry'
import { holesInNode } from '../circuit/occupancy'
import { targetEndpoints } from '../circuit/stepState'
import { circuit, derivedNets } from '../data/circuit'
import { useStep, useStore } from '../state/store'
import { netColor, STRIP_TINT } from './materials'

function TintedHoles({ holes, colour }: { holes: string[]; colour: string }) {
  const mesh = useRef<InstancedMesh>(null)

  useLayoutEffect(() => {
    if (!mesh.current) return // nothing to tint, so no mesh was rendered
    const dummy = new Object3D()
    holes.forEach((hole, i) => {
      const p = holePos(hole)
      dummy.position.set(p.x, p.y + 0.06, p.z)
      dummy.rotation.set(-Math.PI / 2, 0, 0)
      dummy.updateMatrix()
      mesh.current!.setMatrixAt(i, dummy.matrix)
    })
    mesh.current!.instanceMatrix.needsUpdate = true
    mesh.current!.computeBoundingSphere()
  }, [holes])

  if (holes.length === 0) return null
  return (
    <instancedMesh
      key={holes.length}
      ref={mesh}
      args={[undefined, undefined, holes.length]}
      raycast={() => null}
    >
      <planeGeometry args={[2, 2]} />
      <meshBasicMaterial color={colour} transparent opacity={0.75} depthWrite={false} toneMapped={false} />
    </instancedMesh>
  )
}

export function StripHighlight() {
  const step = useStep()
  const net = useStore((s) => s.hoverNet ?? (s.selection?.type === 'net' ? s.selection.id : null))

  const stepHoles = useMemo(() => {
    const targets = targetEndpoints(circuit, step)
    const nodes = new Set(targets.map((e) => nodeOf(circuit, e)))
    return [...nodes]
      .flatMap((node) => holesInNode(circuit, node))
      .filter((hole) => !targets.includes(hole))
  }, [step])

  const netHoles = useMemo(
    () =>
      (derivedNets.find((n) => n.netId === net)?.nodes ?? []).flatMap((node) =>
        holesInNode(circuit, node),
      ),
    [net],
  )

  return net ? (
    <TintedHoles holes={netHoles} colour={netColor(net)} />
  ) : (
    <TintedHoles holes={stepHoles} colour={STRIP_TINT} />
  )
}
