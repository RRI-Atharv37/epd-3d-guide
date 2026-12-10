import { circuit } from '../../data/circuit'

const screenshots = import.meta.glob<string>('../../../docs/tinkercad/*.png', {
  eager: true,
  query: '?url',
  import: 'default',
})

/** From SPEC §1 / tools/verify_circuit.py. */
const NUMBERS: [string, string][] = [
  ['Supply', '5.0 V (USB)'],
  [
    '74HC input thresholds at 5 V',
    'LOW below about 1.5 V, HIGH above about 3.5 V (interpolated from datasheet limits at 4.5 V and 6 V)',
  ],
  ['LED surely ON when the LDR is above', '23.3 kΩ (dark)'],
  ['LED surely OFF when the LDR is below', '4.29 kΩ (bright)'],
  [
    'Between those',
    'undefined zone: the LED may flicker or glow dimly at dusk. This is normal for this design.',
  ],
  ['LED current', 'about 9.5 to 13.6 mA (74HC output abs. max 25 mA)'],
  ['Total supply current', 'under about 20 mA'],
]

function Box({ x, y, w, title, sub }: { x: number; y: number; w: number; title: string; sub: string }) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={44} rx={6} fill="#fff" stroke="#334155" strokeWidth={1.5} />
      <text x={x + w / 2} y={y + 19} textAnchor="middle" fontSize={13} fontWeight="bold" fill="#0F172A">
        {title}
      </text>
      <text x={x + w / 2} y={y + 35} textAnchor="middle" fontSize={12} fill="#475569">
        {sub}
      </text>
    </g>
  )
}

function SignalFlow() {
  const line = { stroke: '#334155', strokeWidth: 2, fill: 'none', markerEnd: 'url(#arrow)' }
  const label = { fontSize: 12, fill: '#334155', textAnchor: 'middle' as const }
  return (
    <svg
      viewBox="0 0 368 190"
      className="w-full"
      role="img"
      aria-label="Signal flow: the light sensor divider feeds an inverter. The inverter and the override switch feed an OR gate, which drives the LED."
    >
      <defs>
        <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto">
          <path d="M0 0 L10 5 L0 10 z" fill="#334155" />
        </marker>
      </defs>
      <Box x={4} y={20} w={104} title="LDR + 10 kΩ" sub="light sensor" />
      <Box x={140} y={20} w={88} title="NOT" sub="74HC04" />
      <Box x={260} y={65} w={104} title="OR" sub="74HC32" />
      <Box x={140} y={110} w={88} title="Switch S1" sub="override" />
      <Box x={260} y={142} w={104} title="LED" sub="via 220 Ω" />
      <path d="M108 42 H138" {...line} />
      <path d="M228 42 H244 V77 H258" {...line} />
      <path d="M228 132 H244 V97 H258" {...line} />
      <path d="M312 109 V140" {...line} />
      <text x={124} y={14} {...label}>
        SENSE
      </text>
      <text x={266} y={36} {...label}>
        NOT_OUT
      </text>
      <text x={262} y={128} {...label}>
        SW
      </text>
      <text x={334} y={129} {...label}>
        OUT
      </text>
    </svg>
  )
}

const heading = 'mt-6 mb-2 text-base font-bold'

export function AboutTab() {
  return (
    <div className="text-sm">
      <h2 className="text-xl font-bold">What it does</h2>
      <p className="mt-2 text-base">
        It is a night-light that switches itself on when the room gets dark. In bright light the red
        LED stays off. Flip the slide switch and the LED stays on whatever the light is.
      </p>
      <p className="mt-2 text-slate-700">
        In logic terms: <code className="rounded bg-slate-100 px-1">{circuit.meta.logic}</code>, where
        S1 is the switch.
      </p>

      <h3 className={heading}>How the signal flows</h3>
      <SignalFlow />
      <p className="mt-2 text-slate-700">
        Bright light lowers the LDR&apos;s resistance, so SENSE is high. The inverter turns that into
        a &quot;it is dark&quot; signal, and the OR gate lights the LED if it is dark or the switch is
        on.
      </p>

      <h3 className={heading}>What each part is for</h3>
      <ul className="space-y-2">
        {circuit.parts.map((part) => (
          <li key={part.id} className="rounded-lg border border-slate-200 p-3">
            <p className="font-bold">
              {part.id} · {part.label}
            </p>
            <ul className="mt-1 text-slate-700">
              {part.pins.map((pin) => (
                <li key={pin.id}>
                  <span className="font-semibold">{part.kind === 'dip14' ? `${pin.id} ${pin.name}` : pin.name}</span>
                  {pin.function ? `: ${pin.function}` : ''}
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>

      <h3 className={heading}>Numbers</h3>
      <table className="w-full">
        <tbody>
          {NUMBERS.map(([what, value]) => (
            <tr key={what} className="border-t border-slate-200 align-top">
              <th scope="row" className="w-2/5 py-1.5 pr-2 text-left font-semibold">
                {what}
              </th>
              <td className="py-1.5">{value}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-3 rounded-lg border border-amber-400 bg-amber-50 p-3 text-amber-950">
        <strong>Optional upgrade:</strong> a 74HC14 is pin-compatible with the 74HC04 and has
        Schmitt-trigger inputs that remove the dusk flicker. It is a design change, so check with the
        professor before using it.
      </p>

      <h3 className={heading}>Differences from the Tinkercad design</h3>
      <ul className="space-y-1.5">
        {circuit.deviationsFromTinkercad.map((d) => (
          <li key={d.id}>
            <strong>{d.id}</strong> {d.what}{' '}
            <span className={d.electricalChange ? 'font-semibold text-amber-800' : 'text-slate-600'}>
              ({d.electricalChange ? 'electrical change' : 'same circuit'})
            </span>
          </li>
        ))}
      </ul>

      <h3 className={heading}>Tinkercad screenshots</h3>
      <ul className="list-disc pl-5">
        {Object.entries(screenshots).map(([path, url]) => (
          <li key={path}>
            <a href={url} target="_blank" rel="noreferrer" className="text-blue-700 underline">
              {path.split('/').pop()}
            </a>
          </li>
        ))}
      </ul>
    </div>
  )
}
