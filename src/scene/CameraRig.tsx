/** Frames the current step in auto mode; leaves the camera alone once the user takes over. */
import { useFrame, useThree } from '@react-three/fiber'
import { damp3 } from 'maath/easing'
import { useEffect, useRef } from 'react'
import { Box3, PerspectiveCamera, Vector3 } from 'three'
import type { OrbitControls } from 'three-stdlib'
import { findPart, findWire } from '../circuit/describe'
import { boardBox, holePos, partBox, TOP_Y, wireBox } from '../circuit/geometry'
import { itemStates, targetEndpoints } from '../circuit/stepState'
import { circuit } from '../data/circuit'
import type { CameraView, Step } from '../data/schema'
import { useStore } from '../state/store'
import { prefersReducedMotion } from './motion'

/** Longest a camera move may take (seconds). */
const MOVE_TIME = 0.6
const MIN_DISTANCE = 62
const MAX_DISTANCE = 300
/** The board is flat, so a bounding-sphere fit needs less than 1x to fill the view. */
const BOARD_PADDING = 0.85
/** Extra headroom to fit the lifted wires in the exploded view. */
const EXPLODED_HEIGHT = 45

interface Angles {
  azimuth: number
  elevation: number
}

const VIEWS: Record<Exclude<CameraView, 'auto'> | 'exploded', Angles> = {
  // low enough to see the gaps between the layers
  exploded: { azimuth: -25, elevation: 24 },
  top: { azimuth: 0, elevation: 89.5 },
  iso: { azimuth: -25, elevation: 50 },
  front: { azimuth: 0, elevation: 22 },
}

/** Holes near the far edge are seen better from higher up. */
const isFarEdge = (endpoint: string) => /^([ab]\d|TOP)/.test(endpoint)

function anglesFor(step: Step): Angles {
  const view = step.camera ?? 'auto'
  if (view !== 'auto') return VIEWS[view]
  const targets = targetEndpoints(circuit, step)
  const farEdge = targets.length > 0 && targets.every(isFarEdge)
  return farEdge ? { ...VIEWS.iso, elevation: 65 } : VIEWS.iso
}

function wholeBoard(stepIndex: number): Box3 {
  const box = boardBox()
  const states = itemStates(circuit, stepIndex)
  for (const part of circuit.parts) {
    if (part.offBoard && states[part.id] !== 'pending') box.union(partBox(part))
  }
  return box
}

function itemBox(id: string): Box3 | null {
  const part = findPart(id)
  if (part) return partBox(part)
  const wire = findWire(id)
  return wire ? wireBox(wire) : null
}

function framing(box: Box3, angles: Angles, padding: number, camera: PerspectiveCamera) {
  const target = box.getCenter(new Vector3())
  const radius = box.getSize(new Vector3()).length() / 2
  const vertical = (camera.fov * Math.PI) / 180
  const horizontal = 2 * Math.atan(Math.tan(vertical / 2) * camera.aspect)
  const distance = Math.min(
    MAX_DISTANCE,
    Math.max(MIN_DISTANCE, (radius * padding) / Math.sin(Math.min(vertical, horizontal) / 2)),
  )
  const az = (angles.azimuth * Math.PI) / 180
  const el = (angles.elevation * Math.PI) / 180
  const position = new Vector3(
    Math.cos(el) * Math.sin(az),
    Math.sin(el),
    Math.cos(el) * Math.cos(az),
  )
    .multiplyScalar(distance)
    .add(target)
  return { position, target }
}

export function CameraRig() {
  const camera = useThree((s) => s.camera) as PerspectiveCamera
  const controls = useThree((s) => s.controls) as OrbitControls | null
  const canvas = useThree((s) => s.gl.domElement)
  const aspect = useThree((s) => Math.round((s.size.width / s.size.height) * 10) / 10)
  const stepIndex = useStore((s) => s.stepIndex)
  const mode = useStore((s) => s.cameraMode)
  const preset = useStore((s) => s.preset)
  const focus = useStore((s) => s.focus)
  const exploded = useStore((s) => s.explode)
  const setMode = useStore((s) => s.setCameraMode)
  const move = useRef<{ position: Vector3; target: Vector3; elapsed: number } | null>(null)
  const placed = useRef(false)
  const lastPreset = useRef(preset?.n ?? 0)

  const go = (goal: { position: Vector3; target: Vector3 }) => {
    if (!controls) return
    if (!placed.current || prefersReducedMotion()) {
      camera.position.copy(goal.position)
      controls.target.copy(goal.target)
      controls.update()
      placed.current = true
      move.current = null
    } else {
      move.current = { ...goal, elapsed: 0 }
    }
  }

  // follow the steps (and the part picked in the Parts tab)
  useEffect(() => {
    if (!controls || mode !== 'auto') return
    const step = circuit.steps[stepIndex]!
    const focused = focus ? itemBox(focus.id) : null
    if (focused) {
      go(framing(focused, VIEWS.iso, 1.6, camera))
    } else if (step.target) {
      const box = itemBox(step.target)!
      for (const e of targetEndpoints(circuit, step)) box.expandByPoint(holePos(e))
      box.min.y = Math.min(box.min.y, TOP_Y)
      go(framing(box, anglesFor(step), 1.6, camera))
    } else {
      const box = wholeBoard(stepIndex)
      if (exploded) box.max.y += EXPLODED_HEIGHT
      go(framing(box, exploded ? VIEWS.exploded : anglesFor(step), BOARD_PADDING, camera))
    }
  }, [controls, mode, stepIndex, focus, aspect, exploded])

  useEffect(() => {
    if (!preset || preset.n === lastPreset.current) return
    lastPreset.current = preset.n
    go(framing(wholeBoard(useStore.getState().stepIndex), VIEWS[preset.view], BOARD_PADDING, camera))
  }, [preset])

  // a drag or scroll hands the camera to the user until they press Auto
  useEffect(() => {
    let start: { x: number; y: number } | null = null
    const takeOver = () => {
      move.current = null
      setMode('free')
    }
    const down = (e: PointerEvent) => (start = { x: e.clientX, y: e.clientY })
    const drag = (e: PointerEvent) => {
      if (start && e.buttons && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 4) {
        start = null
        takeOver()
      }
    }
    canvas.addEventListener('pointerdown', down)
    canvas.addEventListener('pointermove', drag)
    canvas.addEventListener('wheel', takeOver, { passive: true })
    return () => {
      canvas.removeEventListener('pointerdown', down)
      canvas.removeEventListener('pointermove', drag)
      canvas.removeEventListener('wheel', takeOver)
    }
  }, [canvas, setMode])

  useFrame((_, delta) => {
    const m = move.current
    if (!m || !controls) return
    m.elapsed += delta
    damp3(camera.position, m.position, 0.35, delta)
    damp3(controls.target, m.target, 0.35, delta)
    // blend into the goal over the second half so the move ends on time
    const t = Math.min(1, Math.max(0, (m.elapsed - MOVE_TIME / 2) / (MOVE_TIME / 2)))
    const blend = t * t * (3 - 2 * t)
    camera.position.lerp(m.position, blend)
    controls.target.lerp(m.target, blend)
    controls.update()
    if (m.elapsed >= MOVE_TIME) move.current = null
  })

  return null
}
