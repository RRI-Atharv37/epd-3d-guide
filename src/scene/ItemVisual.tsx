/**
 * Wraps a part or wire and draws it according to its state:
 * done (normal), current (emerald outline + pulse + insert animation),
 * pending (hidden or ghost). Also lifts it in the exploded view.
 */
import { Outlines } from '@react-three/drei'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { damp } from 'maath/easing'
import {
  createContext,
  Suspense,
  useContext,
  useLayoutEffect,
  useMemo,
  useRef,
  type ReactNode,
} from 'react'
import type { Group } from 'three'
import { findPart, findWire, netIdOfEndpoint } from '../circuit/describe'
import { simulate } from '../circuit/simulate'
import { itemStates } from '../circuit/stepState'
import { circuit } from '../data/circuit'
import { useStore } from '../state/store'
import { prefersReducedMotion } from './motion'
import { ACCENT, getMaterial, netColor, pulseCurrent, SELECT, type Look, type MaterialName } from './materials'

interface ItemStyle {
  look: Look
  outline: string | null
  /** True while this is the item the current step installs. */
  inserting: boolean
}

const ItemContext = createContext<ItemStyle>({ look: 'normal', outline: null, inserting: false })

export function useLook() {
  const { look, outline, inserting } = useContext(ItemContext)
  const ghost = look === 'ghost'
  return {
    look,
    outline,
    ghost,
    inserting,
    /** Spread onto a mesh: shared material, plus shadow unless the item is a ghost. */
    mesh: (name: MaterialName) => ({ material: getMaterial(name, look), castShadow: !ghost }),
  }
}

/** Put inside the main mesh(es) of an item. */
export function ItemOutline({ angle }: { angle?: number }) {
  const { outline } = useContext(ItemContext)
  if (!outline) return null
  return <Outlines color={outline} thickness={2.5} angle={angle} />
}

/** Drives the emissive pulse shared by all "current" materials. */
export function Pulse() {
  useFrame(({ clock }) => pulseCurrent(clock.elapsedTime, prefersReducedMotion()))
  return null
}

/** Exploded view: how high each kind of item floats. */
function explodeLayer(id: string, type: 'part' | 'wire'): number {
  if (type === 'wire') return 3
  const kind = findPart(id)!.kind
  return kind === 'power-5v' ? 0 : kind === 'dip14' ? 1 : 2
}
const LAYER_HEIGHT = 15
/** A part being installed starts this high and takes this long to drop in. */
const DROP_HEIGHT = 12
const DROP_TIME = 0.6

function Motion({ drop, lift, children }: { drop: boolean; lift: number; children: ReactNode }) {
  const group = useRef<Group>(null)
  const elapsed = useRef(DROP_TIME)
  const raised = useRef({ y: 0 })

  const place = () => {
    const left = 1 - elapsed.current / DROP_TIME
    group.current!.position.y = raised.current.y + DROP_HEIGHT * left ** 3
  }

  // replays every time the step is entered; leaving it jumps to the final position
  useLayoutEffect(() => {
    elapsed.current = drop && !prefersReducedMotion() ? 0 : DROP_TIME
    place()
  }, [drop])

  useFrame((_, delta) => {
    const dt = Math.min(delta, 1 / 30)
    elapsed.current = Math.min(DROP_TIME, elapsed.current + dt)
    if (prefersReducedMotion()) raised.current.y = lift
    else damp(raised.current, 'y', lift, 0.2, dt)
    place()
  })

  return <group ref={group}>{children}</group>
}

export function ItemVisual({
  id,
  type,
  children,
}: {
  id: string
  type: 'part' | 'wire'
  children: ReactNode
}) {
  const stepIndex = useStore((s) => s.stepIndex)
  const simulating = useStore((s) => s.simActive)
  // the simulation shows the finished build, whatever step you are on
  const state = useMemo(
    () => (simulating ? 'done' : itemStates(circuit, stepIndex)[id]!),
    [simulating, stepIndex, id],
  )
  const lit = useStore(
    (s) =>
      s.simActive &&
      findPart(id)?.kind === 'led-5mm' &&
      simulate(circuit, s.lightLevel, s.switchPos).led,
  )
  const showGhosts = useStore((s) => s.showGhosts)
  const selected = useStore((s) => s.selection?.type === type && s.selection.id === id)
  const highlightedNet = useStore(
    (s) => s.hoverNet ?? (s.selection?.type === 'net' ? s.selection.id : null),
  )
  const exploded = useStore((s) => s.explode)
  const select = useStore((s) => s.select)
  const setHover = useStore((s) => s.setHover)

  const wire = type === 'wire' ? findWire(id) : undefined
  const inNet = !!wire && !!highlightedNet && netIdOfEndpoint(wire.from) === highlightedNet

  // A pending item only shows as a ghost, or when something asks to see it.
  if (state === 'pending' && !showGhosts && !selected && !inNet) return null

  // a pending item that was picked from a list is drawn solid so it can be seen
  let look: Look =
    state === 'current' ? 'current' : state === 'pending' && !selected ? 'ghost' : 'normal'
  if (inNet) look = `tint:${netColor(highlightedNet)}`
  if (lit) look = 'lit'
  const outline = selected ? SELECT : state === 'current' ? ACCENT : null

  const hover = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation()
    setHover({ type, id, x: e.nativeEvent.offsetX, y: e.nativeEvent.offsetY })
  }

  return (
    <group
      name={id}
      onPointerMove={hover}
      onPointerOut={() => setHover(null)}
      onClick={(e) => {
        e.stopPropagation()
        if (e.delta < 5) select({ type, id })
      }}
    >
      <ItemContext value={{ look, outline, inserting: state === 'current' }}>
        <Motion
          drop={type === 'part' && state === 'current'}
          lift={exploded ? explodeLayer(id, type) * LAYER_HEIGHT : 0}
        >
          {/* its own boundary: loading a label must not blank the rest of the scene */}
          <Suspense fallback={null}>{children}</Suspense>
        </Motion>
      </ItemContext>
    </group>
  )
}
