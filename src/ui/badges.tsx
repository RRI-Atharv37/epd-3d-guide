import { findNet } from '../circuit/describe'
import { netColor } from '../scene/materials'

/** A net's name in its colour. */
export function NetBadge({ netId }: { netId: string | null }) {
  const net = findNet(netId)
  if (!net) return <span className="text-xs text-slate-600">not connected</span>
  return (
    <span
      className="inline-block rounded-full px-2 py-0.5 text-xs font-semibold text-white"
      style={{ background: netColor(net.id) }}
    >
      {net.name}
    </span>
  )
}
