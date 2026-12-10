import { nodeOf } from '../circuit/connectivity'
import {
  endpointName,
  findPart,
  findWire,
  jumperName,
  netIdOfEndpoint,
  netName,
  occupantText,
  pinsOnNode,
} from '../circuit/describe'
import { circuit } from '../data/circuit'
import { useStore, type Hover } from '../state/store'

function lines({ type, id }: NonNullable<Hover>): string[] {
  if (type === 'part') {
    const part = findPart(id)!
    return [`${part.id} · ${part.label}`]
  }
  if (type === 'wire') {
    const wire = findWire(id)!
    return [`${jumperName(wire)} ${wire.id}`, `${endpointName(wire.from)} → ${endpointName(wire.to)}`]
  }
  const net = netIdOfEndpoint(id)
  const used = net !== null || pinsOnNode(nodeOf(circuit, id)).length > 0
  return [
    endpointName(id),
    used ? `Net: ${netName(net)}` : 'No connection on this strip',
    `In this hole: ${occupantText(id)}`,
  ]
}

export function Tooltip() {
  const hover = useStore((s) => s.hover)
  if (!hover) return null
  const [title, ...rest] = lines(hover)
  return (
    <div
      role="tooltip"
      className="pointer-events-none absolute z-40 max-w-64 rounded-md bg-slate-900 px-2.5 py-1.5 text-xs text-white shadow-lg"
      style={{ left: hover.x + 14, top: hover.y + 14 }}
    >
      <div className="font-bold">{title}</div>
      {rest.map((line) => (
        <div key={line}>{line}</div>
      ))}
    </div>
  )
}
