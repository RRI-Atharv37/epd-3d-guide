import { circuit } from '../../data/circuit'
import type { PartKind } from '../../data/schema'
import { BAND_HEX } from '../../scene/materials'
import { useStore } from '../../state/store'

const KIND_DOT: Record<PartKind, string> = {
  'power-5v': '#2E7D32',
  dip14: '#1E1E1E',
  ldr: '#B4531B',
  resistor: '#D9C08C',
  'slide-switch-spdt': '#6B7280',
  'led-5mm': '#D32F2F',
}

export function PartsTab() {
  const have = useStore((s) => s.have)
  const selected = useStore((s) => (s.selection?.type === 'part' ? s.selection.id : null))
  const { toggleHave, focusPart } = useStore.getState()
  const count = circuit.parts.filter((p) => have[p.id]).length

  return (
    <div>
      <h2 className="text-xl font-bold">Parts</h2>
      <p className="mb-3 text-sm text-slate-600">
        {count} of {circuit.parts.length} ready. Tap a name to find it on the board.
      </p>
      <ul className="space-y-2">
        {circuit.parts.map((part) => (
          <li
            key={part.id}
            className={`flex gap-3 rounded-lg border p-3 ${selected === part.id ? 'border-blue-600 bg-blue-50' : 'border-slate-200'}`}
          >
            <input
              type="checkbox"
              checked={!!have[part.id]}
              onChange={() => toggleHave(part.id)}
              aria-label={`I have it: ${part.label}`}
              title="I have it"
              className="mt-1 h-5 w-5 shrink-0 accent-emerald-600"
            />
            <div className="min-w-0 text-sm">
              <button
                type="button"
                onClick={() => focusPart(part.id)}
                aria-label={`Show ${part.label} in 3D`}
                className="flex items-center gap-2 text-left font-bold hover:underline"
              >
                <span
                  aria-hidden
                  className="inline-block h-3 w-3 shrink-0 rounded-full border border-slate-400"
                  style={{ background: KIND_DOT[part.kind] }}
                />
                {part.id} · {part.label}
              </button>
              <p className="text-slate-700">{part.value}</p>
              {part.bands && (
                <p className="mt-1 flex flex-wrap gap-1" aria-label="Colour bands">
                  {part.bands.map((band, i) => (
                    <span
                      key={i}
                      className="rounded border border-slate-400 px-1.5 text-xs font-semibold"
                      style={{
                        background: BAND_HEX[band],
                        color: band === 'gold' || band === 'orange' ? '#111' : '#fff',
                      }}
                    >
                      {band}
                    </span>
                  ))}
                </p>
              )}
              <p className="mt-1 text-xs text-slate-600">Buy: {part.buy}</p>
            </div>
          </li>
        ))}
      </ul>
      <p className="mt-4 rounded-lg bg-slate-100 p-3 text-sm">
        <strong>Also needed:</strong> jumper wire kit (22 AWG solid core or pre-cut), multimeter with
        continuity beep, USB charger or port.
      </p>
    </div>
  )
}
