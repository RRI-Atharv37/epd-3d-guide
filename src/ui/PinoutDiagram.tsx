/** Top view of a DIP-14: notch on the left, pins numbered counter-clockwise. */
import { netIdOfPin } from '../circuit/describe'
import { circuit } from '../data/circuit'
import type { Part } from '../data/schema'
import { netColor } from '../scene/materials'

const WIDTH = 368
const PIN_GAP = 46
const FIRST_X = 46
const BODY = { top: 72, bottom: 148 }
const HEIGHT = 222

function marking(ref: string, name: string): { text: string; fill: string; ink: string } {
  if (circuit.noConnect.includes(ref)) return { text: 'open', fill: '#FFFFFF', ink: '#475569' }
  const net = netIdOfPin(ref)
  // an input on the ground net that is not the chip's own GND pin is an unused input
  if (net === 'GND' && name !== 'GND') return { text: '→ GND', fill: '#94A3B8', ink: '#334155' }
  return { text: net ?? '', fill: netColor(net), ink: netColor(net) }
}

export function PinoutDiagram({ part }: { part: Part }) {
  return (
    <figure className="mt-3">
      <figcaption className="text-sm font-semibold">
        {part.id} · {part.label}
      </figcaption>
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className="w-full"
        role="img"
        aria-label={`Pinout of ${part.label}: ${part.pins
          .map((p) => `pin ${p.id} ${p.name} ${marking(`${part.id}.${p.id}`, p.name).text}`)
          .join(', ')}`}
      >
        <rect
          x={18}
          y={BODY.top}
          width={WIDTH - 36}
          height={BODY.bottom - BODY.top}
          rx={6}
          fill="#1E293B"
        />
        <path
          d={`M18 ${(BODY.top + BODY.bottom) / 2 - 12} a12 12 0 0 1 0 24 z`}
          fill="#F8FAFC"
        />
        <circle cx={FIRST_X} cy={BODY.bottom - 24} r={4} fill="#CBD5E1" />
        <text
          x={WIDTH / 2}
          y={(BODY.top + BODY.bottom) / 2 + 5}
          textAnchor="middle"
          fill="#F8FAFC"
          fontSize={16}
          fontWeight="bold"
        >
          {part.value}
        </text>
        {part.pins.map((pin) => {
          const n = Number(pin.id)
          const bottom = n <= 7
          const slot = bottom ? n - 1 : 14 - n
          const x = FIRST_X + slot * PIN_GAP
          const mark = marking(`${part.id}.${pin.id}`, pin.name)
          // net names alternate between two heights so they do not collide
          const far = slot % 2 === 1 ? 15 : 0
          const edge = bottom ? BODY.bottom : BODY.top
          const out = bottom ? 1 : -1
          return (
            <g key={pin.id}>
              <rect
                x={x - 8}
                y={bottom ? edge : edge - 18}
                width={16}
                height={18}
                fill={mark.fill}
                stroke="#334155"
                strokeDasharray={mark.text === 'open' ? '3 2' : undefined}
              />
              <text x={x} y={edge - out * 7 + 4} textAnchor="middle" fill="#F8FAFC" fontSize={12}>
                {pin.id}
              </text>
              <text
                x={x}
                y={edge + out * 33 + 4}
                textAnchor="middle"
                fill="#0F172A"
                fontSize={12}
                fontWeight="bold"
              >
                {pin.name}
              </text>
              <text
                x={x}
                y={edge + out * (49 + far) + 4}
                textAnchor="middle"
                fill={mark.ink}
                fontSize={12}
              >
                {mark.text}
              </text>
            </g>
          )
        })}
      </svg>
    </figure>
  )
}
