import { RoundedBox } from '@react-three/drei'
import type { ThreeEvent } from '@react-three/fiber'
import { useLayoutEffect, useMemo, useRef } from 'react'
import { CanvasTexture, InstancedMesh, Object3D, SRGBColorSpace, Vector3 } from 'three'
import {
  allHoles,
  BOARD,
  colX,
  columns,
  holePos,
  PITCH,
  RAIL_Z,
  rowZ,
  TOP_Y,
} from '../circuit/geometry'
import { circuit } from '../data/circuit'
import { useStore } from '../state/store'
import { getMaterial } from './materials'

const CHANNEL_WIDTH = 2.5
const CHANNEL_DEPTH = 1
const BASE_HEIGHT = BOARD.height - CHANNEL_DEPTH
const HALF_DEPTH = (BOARD.depth - CHANNEL_WIDTH) / 2
/** Texture resolution of the printed markings. */
const PX_PER_MM = 20

/** Rail stripes, +/- signs, column numbers and row letters, upright from the front. */
function printedTexture(): CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = BOARD.width * PX_PER_MM
  canvas.height = BOARD.depth * PX_PER_MM
  const g = canvas.getContext('2d')!
  const px = (x: number) => (x + BOARD.width / 2) * PX_PER_MM
  const py = (z: number) => (z + BOARD.depth / 2) * PX_PER_MM
  const text = (value: string, x: number, z: number, size: number, colour = '#374151') => {
    g.fillStyle = colour
    g.font = `bold ${size * PX_PER_MM}px system-ui, sans-serif`
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillText(value, px(x), py(z))
  }

  const edge = colX(1) + 1
  const stripe = (z: number, colour: string) => {
    g.fillStyle = colour
    g.fillRect(px(-edge), py(z) - 0.25 * PX_PER_MM, edge * 2 * PX_PER_MM, 0.5 * PX_PER_MM)
  }
  const RED = '#C62828'
  const BLUE = '#1E3A8A'
  for (const rail of circuit.board.rails) {
    const z = RAIL_Z[rail]!
    const positive = rail.endsWith('+')
    const colour = positive ? RED : BLUE
    // the stripe runs on the outer side of TOP+ / BOT- and the inner side of TOP- / BOT+
    const offset = rail === 'TOP+' ? -1.7 : rail === 'TOP-' ? 1.7 : rail === 'BOT+' ? -1.7 : 1.7
    stripe(z + offset, colour)
    for (const x of [-39.4, 39.4]) text(positive ? '+' : '−', x, z, 3, colour)
  }

  for (const col of columns()) {
    text(String(col), colX(col), rowZ('a') - 2.2, 1.35)
    text(String(col), colX(col), rowZ('j') + 2.2, 1.35)
  }
  for (const row of [...circuit.board.rowsTop, ...circuit.board.rowsBottom]) {
    for (const x of [-39.4, 39.4]) text(row, x, rowZ(row), 1.9)
  }

  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 8
  return texture
}

/** The hole under a point on the board surface, if any. */
function holeAt(holes: string[], point: Vector3): string | undefined {
  if (Math.abs(point.y - TOP_Y) > 0.6) return undefined
  return holes.find((hole) => {
    const p = holePos(hole)
    return Math.abs(p.x - point.x) <= PITCH / 2 && Math.abs(p.z - point.z) <= PITCH / 2
  })
}

export function Breadboard() {
  const holes = useMemo(allHoles, [])
  const holeMesh = useRef<InstancedMesh>(null)
  const print = useMemo(printedTexture, [])
  const board = getMaterial('board')
  const setHover = useStore((s) => s.setHover)
  const select = useStore((s) => s.select)

  useLayoutEffect(() => {
    const dummy = new Object3D()
    holes.forEach((hole, i) => {
      const p = holePos(hole)
      dummy.position.set(p.x, TOP_Y - 0.19, p.z)
      dummy.updateMatrix()
      holeMesh.current!.setMatrixAt(i, dummy.matrix)
    })
    holeMesh.current!.instanceMatrix.needsUpdate = true
    holeMesh.current!.computeBoundingSphere()
  }, [holes])

  const hover = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation()
    const hole = holeAt(holes, e.point)
    setHover(
      hole ? { type: 'hole', id: hole, x: e.nativeEvent.offsetX, y: e.nativeEvent.offsetY } : null,
    )
  }

  return (
    <group
      onPointerMove={hover}
      onPointerOut={() => setHover(null)}
      onClick={(e) => {
        e.stopPropagation()
        if (e.delta >= 5) return
        const hole = holeAt(holes, e.point)
        select(hole ? { type: 'hole', id: hole } : null)
      }}
    >
      <RoundedBox
        args={[BOARD.width, BASE_HEIGHT, BOARD.depth]}
        radius={1}
        position={[0, BASE_HEIGHT / 2, 0]}
        material={board}
        castShadow
        receiveShadow
      />
      {/* the two raised halves leave the centre channel between them */}
      {[-1, 1].map((side) => (
        <mesh
          key={side}
          material={board}
          position={[0, TOP_Y - (CHANNEL_DEPTH + 0.5) / 2, side * (CHANNEL_WIDTH / 2 + HALF_DEPTH / 2)]}
          receiveShadow
        >
          <boxGeometry args={[BOARD.width - 0.6, CHANNEL_DEPTH + 0.5, HALF_DEPTH - 0.3]} />
        </mesh>
      ))}
      <mesh position={[0, BASE_HEIGHT + 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[BOARD.width - 0.6, CHANNEL_WIDTH]} />
        <meshStandardMaterial color="#CFCFCF" />
      </mesh>
      {/* holes: 1 mm dark squares, 0.4 mm deep */}
      <instancedMesh ref={holeMesh} args={[undefined, undefined, holes.length]}>
        <boxGeometry args={[1, 0.4, 1]} />
        <meshStandardMaterial color="#2B2B2B" roughness={0.9} />
      </instancedMesh>
      <mesh position={[0, TOP_Y + 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[BOARD.width, BOARD.depth]} />
        <meshBasicMaterial map={print} transparent depthWrite={false} toneMapped={false} />
      </mesh>
    </group>
  )
}
