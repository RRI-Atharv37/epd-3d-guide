/** Floating details of whatever was clicked in the 3D view. */
import {
  endpointName,
  findNet,
  findPart,
  findWire,
  jumperName,
  netIdOfEndpoint,
  netIdOfPin,
  occupantText,
} from '../circuit/describe'
import { useStore, type Selection } from '../state/store'
import { NetBadge } from './badges'

function PartDetails({ id }: { id: string }) {
  const part = findPart(id)!
  return (
    <>
      <h2 className="font-bold">
        {part.id} · {part.label}
      </h2>
      <p className="text-slate-600">{part.value}</p>
      <table className="mt-2 w-full">
        <tbody>
          {part.pins.map((pin) => (
            <tr key={pin.id} className="border-t border-slate-200 align-top">
              <th scope="row" className="py-1 pr-2 text-left font-semibold">
                {pin.id}
                {part.kind === 'dip14' ? ` ${pin.name}` : ''}
                {pin.function && (
                  <span className="block font-normal text-slate-600">{pin.function}</span>
                )}
              </th>
              <td className="py-1 pr-2 font-mono">{part.placement[pin.id] ?? 'header'}</td>
              <td className="py-1 text-right">
                <NetBadge netId={netIdOfPin(`${part.id}.${pin.id}`)} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  )
}

function WireDetails({ id }: { id: string }) {
  const wire = findWire(id)!
  return (
    <>
      <h2 className="font-bold">
        {jumperName(wire)} {wire.id}
      </h2>
      <p className="mt-1 font-mono">
        {endpointName(wire.from)} → {endpointName(wire.to)}
      </p>
      <p className="mt-1">
        <NetBadge netId={netIdOfEndpoint(wire.from)} />
      </p>
      <p className="mt-2 text-slate-700">{wire.purpose}</p>
    </>
  )
}

function HoleDetails({ id }: { id: string }) {
  return (
    <>
      <h2 className="font-bold">Hole {endpointName(id)}</h2>
      <p className="mt-1">
        <NetBadge netId={netIdOfEndpoint(id)} />
      </p>
      <p className="mt-2 text-slate-700">In this hole: {occupantText(id)}</p>
    </>
  )
}

function Details({ selection }: { selection: NonNullable<Selection> }) {
  switch (selection.type) {
    case 'part':
      return <PartDetails id={selection.id} />
    case 'wire':
      return <WireDetails id={selection.id} />
    case 'hole':
      return <HoleDetails id={selection.id} />
    case 'net':
      return <h2 className="font-bold">Net: {findNet(selection.id)?.name}</h2>
  }
}

export function SelectionCard() {
  const selection = useStore((s) => s.selection)
  const select = useStore((s) => s.select)
  if (!selection) return null
  return (
    <section
      aria-label="Selected item"
      className="absolute bottom-2 left-2 z-30 max-h-[70%] w-72 max-w-[calc(100%-1rem)] overflow-y-auto rounded-lg border border-blue-600 bg-white p-3 text-xs shadow-lg"
    >
      <button
        type="button"
        onClick={() => select(null)}
        aria-label="Close details"
        className="float-right ml-2 rounded px-1.5 text-base leading-none text-slate-600 hover:bg-slate-100"
      >
        ×
      </button>
      <Details selection={selection} />
    </section>
  )
}
