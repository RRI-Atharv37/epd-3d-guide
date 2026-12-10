import { nodeOf } from '../../circuit/connectivity'
import { endpointName, jumperName, netIdOfEndpoint, splitRef } from '../../circuit/describe'
import { holesInNode } from '../../circuit/occupancy'
import { circuit, derivedNets } from '../../data/circuit'
import type { Net } from '../../data/schema'
import { netColor } from '../../scene/materials'
import { useStore } from '../../state/store'
import { PinoutDiagram } from '../PinoutDiagram'

/** "U1.14 · 74HC04 pin 14 VCC" */
function pinLine(ref: string): string {
  const { part, pinId, name } = splitRef(ref)
  const what = part.kind === 'dip14' ? part.value : part.label
  return `${ref} · ${what} pin ${pinId} ${name}`
}

/** "TOP+ rail" or "a25–e25", followed by the holes in use there. */
function nodeLine(node: string, used: string[]): string {
  const rail = /^rail:(.+)$/.exec(node)
  const inUse = used.filter((hole) => nodeOf(circuit, hole) === node)
  if (rail) return `${rail[1]} rail (holes used: ${inUse.map((h) => h.split(':')[1]).join(', ')})`
  const holes = holesInNode(circuit, node).sort()
  return `${holes[0]}–${holes[holes.length - 1]} (used: ${inUse.sort().join(', ')})`
}

function NetCard({ net }: { net: Net }) {
  const selected = useStore((s) => s.selection?.type === 'net' && s.selection.id === net.id)
  const { setHoverNet, select } = useStore.getState()
  const nodes = derivedNets.find((n) => n.netId === net.id)?.nodes ?? []
  const wires = circuit.wires.filter((w) => netIdOfEndpoint(w.from) === net.id)
  const used = [
    ...circuit.parts.flatMap((p) => Object.values(p.placement)),
    ...circuit.wires.flatMap((w) => [w.from, w.to]),
  ]
  const colour = netColor(net.id)

  return (
    <li
      data-testid={`net-${net.id}`}
      onMouseEnter={() => setHoverNet(net.id)}
      onMouseLeave={() => setHoverNet(null)}
      className={`overflow-hidden rounded-lg border ${selected ? 'ring-2 ring-blue-600' : ''}`}
      style={{ borderColor: colour }}
    >
      <button
        type="button"
        aria-pressed={selected}
        aria-label={`Highlight the ${net.name} connection in 3D`}
        onClick={() => select(selected ? null : { type: 'net', id: net.id })}
        onFocus={() => setHoverNet(net.id)}
        onBlur={() => setHoverNet(null)}
        className="flex w-full items-center justify-between px-3 py-1.5 text-left font-bold text-white"
        style={{ background: colour }}
      >
        <span>{net.name}</span>
        <span className="text-xs font-semibold">{net.id}</span>
      </button>
      <dl className="space-y-2 p-3 text-sm">
        <div>
          <dt className="text-xs font-bold uppercase text-slate-600">Pins</dt>
          {net.nodes.map((ref) => (
            <dd key={ref}>{pinLine(ref)}</dd>
          ))}
        </div>
        <div>
          <dt className="text-xs font-bold uppercase text-slate-600">Holes and rails</dt>
          {nodes.map((node) => (
            <dd key={node} className="font-mono text-xs">
              {nodeLine(node, used)}
            </dd>
          ))}
        </div>
        {wires.length > 0 && (
          <div>
            <dt className="text-xs font-bold uppercase text-slate-600">Wires</dt>
            {wires.map((w) => (
              <dd key={w.id}>
                {w.id} · {jumperName(w)}, {endpointName(w.from)} → {endpointName(w.to)}
              </dd>
            ))}
          </div>
        )}
      </dl>
    </li>
  )
}

export function ConnectionsTab() {
  return (
    <div>
      <h2 className="text-xl font-bold">Connections</h2>
      <p className="mb-3 text-sm text-slate-600">
        Each card is one electrical connection. Point at it (or tap its title) to light it up.
      </p>
      <ul className="space-y-3">
        {circuit.nets.map((net) => (
          <NetCard key={net.id} net={net} />
        ))}
      </ul>

      <h3 className="mt-5 font-bold">No-connect pins</h3>
      <p className="text-sm text-slate-600">Unused outputs. Nothing else goes in their strips.</p>
      <ul className="mt-1 text-sm">
        {circuit.noConnect.map((ref) => (
          <li key={ref}>
            {pinLine(ref)} ({splitRef(ref).part.placement[splitRef(ref).pinId]})
          </li>
        ))}
      </ul>

      <h3 className="mt-5 font-bold">Chip pinouts</h3>
      {circuit.parts
        .filter((p) => p.kind === 'dip14')
        .map((p) => (
          <PinoutDiagram key={p.id} part={p} />
        ))}
    </div>
  )
}
