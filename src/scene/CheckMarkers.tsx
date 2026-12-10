/** 3D extras for the Check tab: multimeter probes, a pointed-out pin, simulated levels. */
import { Html } from '@react-three/drei'
import { useThree } from '@react-three/fiber'
import { endpointName, pinText, splitRef } from '../circuit/describe'
import { holePos } from '../circuit/geometry'
import { continuityTests } from '../circuit/probes'
import { signalPins, simulate } from '../circuit/simulate'
import { circuit } from '../data/circuit'
import { useStore } from '../state/store'
import { SELECT } from './materials'

const tests = continuityTests(circuit)
const pins = signalPins(circuit)

const holeOfPin = (ref: string) => {
  const { part, pinId } = splitRef(ref)
  return holePos(part.placement[pinId]!)
}

function Label({ text, dy = 0, className }: { text: string; dy?: number; className: string }) {
  return (
    <Html zIndexRange={[25, 0]} style={{ pointerEvents: 'none' }}>
      <div className="relative">
        <div
          className="absolute left-0 w-px bg-slate-700"
          style={{ top: Math.min(0, dy), height: Math.abs(dy) }}
        />
        <div
          className={`absolute left-0 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-full border px-2 py-0.5 text-xs font-bold shadow ${className}`}
          style={{ top: dy }}
        >
          {text}
        </div>
      </div>
    </Html>
  )
}

/** A multimeter probe: a cone with its tip in the hole. */
function Probe({ hole, colour, name, dy }: { hole: string; colour: string; name: string; dy: number }) {
  const p = holePos(hole)
  return (
    <group position={[p.x, p.y, p.z]}>
      <mesh position={[0, 4, 0]} rotation={[Math.PI, 0, 0]} raycast={() => null}>
        <coneGeometry args={[1.4, 8, 20]} />
        <meshStandardMaterial color={colour} />
      </mesh>
      <group position={[0, 8, 0]}>
        <Label
          text={`${name} probe: ${endpointName(hole)}`}
          dy={dy}
          className="border-slate-700 bg-white text-slate-900"
        />
      </group>
    </group>
  )
}

export function CheckMarkers() {
  const ready = useThree((s) => !!s.events.connected)
  const probe = useStore((s) => tests.find((t) => t.id === s.probe))
  const pin = useStore((s) => s.highlightPin)
  const simulating = useStore((s) => s.simActive)
  const light = useStore((s) => s.lightLevel)
  const position = useStore((s) => s.switchPos)
  if (!ready) return null
  const result = simulating ? simulate(circuit, light, position) : null

  return (
    <group>
      {probe && (
        <group key={probe.id}>
          <Probe hole={probe.a} colour="#DC2626" name="Red" dy={-44} />
          <Probe hole={probe.b} colour="#111827" name="Black" dy={-18} />
        </group>
      )}
      {pin && !simulating && (
        <group key={pin} position={holeOfPin(pin)}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.4, 0]} raycast={() => null}>
            <torusGeometry args={[1.5, 0.3, 10, 32]} />
            <meshBasicMaterial color={SELECT} toneMapped={false} />
          </mesh>
          <Label text={pinText(pin)} dy={-60} className="border-blue-700 bg-blue-700 text-white" />
        </group>
      )}
      {result &&
        pins.map(({ ref, netId }) => {
          const high = result[netId as keyof typeof result]
          const { part } = splitRef(ref)
          // stack the labels of one chip so neighbouring pins stay readable
          const ofChip = pins.filter((p) => p.ref.startsWith(`${part.id}.`))
          const level = ofChip.length - 1 - ofChip.findIndex((p) => p.ref === ref)
          return (
            <group key={ref} position={holeOfPin(ref)}>
              <Label
                text={`${ref} ${high ? 'HIGH' : 'LOW'}`}
                dy={34 + level * 24}
                className={
                  high
                    ? 'border-red-700 bg-red-700 text-white'
                    : 'border-slate-700 bg-white text-slate-900'
                }
              />
            </group>
          )
        })}
    </group>
  )
}
