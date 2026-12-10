/** Rings and labels on the holes the current step uses. */
import { Html } from '@react-three/drei'
import { useThree } from '@react-three/fiber'
import { findPart, holeLabel } from '../circuit/describe'
import { holePos } from '../circuit/geometry'
import { targetEndpoints } from '../circuit/stepState'
import { circuit } from '../data/circuit'
import { useStep } from '../state/store'
import { ACCENT } from './materials'

/** Gap between a hole and its first label, and between stacked labels (screen px). */
const FIRST = 30
/** Parts stand above their holes, so labels above them are lifted clear. */
const FIRST_ABOVE_CHIP = 66
const FIRST_ABOVE_PART = 122
const STACK = 23

/**
 * Where each label sits relative to its hole (px, negative is up), so neighbours do
 * not overlap: labels on the same side are stacked at different heights.
 */
function labelOffsets(endpoints: string[], above: number): Map<string, number> {
  const holes = endpoints.map((e) => ({ e, p: holePos(e) }))
  const zs = holes.map((h) => h.p.z)
  const spread = Math.max(...zs) - Math.min(...zs)
  const middle = (Math.max(...zs) + Math.min(...zs)) / 2
  // holes on both sides: split them. Otherwise hang labels below holes in the near half
  // (clear of the part standing on them) and above holes in the far half.
  const isNear = (h: { p: { z: number } }) => h.p.z > (spread > 2 ? middle : 0)
  const byX = holes.sort((a, b) => a.p.x - b.p.x)
  const farApart = holes.length === 2 && Math.abs(holes[0]!.p.x - holes[1]!.p.x) > 15
  const offsets = new Map<string, number>()
  // Above the board the stack climbs left to right; below it, right to left. In the
  // angled view rows rise to the right, so this keeps both stacks spread out.
  byX
    .filter((h) => !isNear(h))
    .forEach((h, i) => offsets.set(h.e, -(above + (farApart ? 0 : i) * STACK)))
  byX
    .filter(isNear)
    .reverse()
    .forEach((h, i) => offsets.set(h.e, FIRST + (farApart ? 0 : i) * STACK))
  return offsets
}

export function HoleMarkers() {
  const step = useStep()
  // <Html> remounts its DOM root when the event target changes, which loses the label,
  // so wait until the canvas has connected its events.
  const ready = useThree((s) => !!s.events.connected)
  const endpoints = targetEndpoints(circuit, step)
  if (!ready || endpoints.length === 0) return null
  const chip = findPart(step.target ?? '')?.kind === 'dip14'
  const above = step.kind !== 'part' ? FIRST : chip ? FIRST_ABOVE_CHIP : FIRST_ABOVE_PART
  const offsets = labelOffsets(endpoints, above)

  return (
    <group>
      {endpoints.map((endpoint) => {
        const p = holePos(endpoint)
        const dy = offsets.get(endpoint)!
        return (
          <group key={`${step.id}-${endpoint}`} position={[p.x, p.y + 0.3, p.z]}>
            <mesh rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}>
              <torusGeometry args={[1.3, 0.22, 10, 32]} />
              <meshBasicMaterial color={ACCENT} toneMapped={false} />
            </mesh>
            <Html zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
              <div className="relative">
                <div
                  className="absolute left-0 w-px bg-emerald-600"
                  style={{ top: Math.min(0, dy), height: Math.abs(dy) }}
                />
                <div
                  data-testid={`hole-label-${endpoint}`}
                  className="absolute left-0 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-full border border-emerald-600 bg-white px-2 py-0.5 text-xs font-semibold text-slate-900 shadow"
                  style={{ top: dy }}
                >
                  {holeLabel(endpoint)}
                </div>
              </div>
            </Html>
          </group>
        )
      })}
    </group>
  )
}
