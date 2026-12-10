import { useEffect } from 'react'
import { endpointName, pinText } from '../../circuit/describe'
import { continuityTests, type ProbeTest } from '../../circuit/probes'
import { simulate } from '../../circuit/simulate'
import { circuit } from '../../data/circuit'
import { useStore } from '../../state/store'

const tests = continuityTests(circuit)

function PassFail({ id, label }: { id: string; label: string }) {
  const result = useStore((s) => s.checks[id])
  const setCheck = useStore((s) => s.setCheck)
  const button = 'rounded border px-2 py-1 text-xs font-bold'
  return (
    <span className="flex shrink-0 gap-1">
      <button
        type="button"
        aria-pressed={result === 'pass'}
        aria-label={`Mark passed: ${label}`}
        onClick={() => setCheck(id, 'pass')}
        className={`${button} ${result === 'pass' ? 'border-emerald-700 bg-emerald-700 text-white' : 'border-slate-300 hover:bg-slate-100'}`}
      >
        Pass
      </button>
      <button
        type="button"
        aria-pressed={result === 'fail'}
        aria-label={`Mark failed: ${label}`}
        onClick={() => setCheck(id, 'fail')}
        className={`${button} ${result === 'fail' ? 'border-red-700 bg-red-700 text-white' : 'border-slate-300 hover:bg-slate-100'}`}
      >
        Fail
      </button>
    </span>
  )
}

function ContinuityRow({ test }: { test: ProbeTest }) {
  const active = useStore((s) => s.probe === test.id)
  const showProbe = useStore((s) => s.showProbe)
  const short = test.kind === 'short'
  return (
    <li
      data-testid={`test-${test.id}`}
      className={`flex items-center gap-2 rounded-lg border p-2 ${
        short ? 'border-2 border-red-600 bg-red-50' : active ? 'border-blue-600' : 'border-slate-200'
      } ${active ? 'ring-2 ring-blue-600' : ''}`}
    >
      <button
        type="button"
        aria-pressed={active}
        aria-label={`Show probe points for: ${test.title}`}
        onClick={() => showProbe(active ? null : test.id)}
        className="min-w-0 flex-1 text-left"
      >
        <span className={`block font-semibold ${short ? 'text-red-800' : ''}`}>{test.title}</span>
        <span className="block font-mono text-xs text-slate-600">
          {endpointName(test.a)} ↔ {endpointName(test.b)}
        </span>
        <span className={`text-xs font-bold ${test.beep ? 'text-emerald-800' : 'text-red-800'}`}>
          {test.beep ? '♪ Should beep' : '✕ Must NOT beep'}
        </span>
      </button>
      <PassFail id={test.id} label={test.title} />
    </li>
  )
}

const GROUPS: { title: string; note: string; kinds: ProbeTest['kind'][] }[] = [
  {
    title: 'Must NOT beep',
    note: 'Do the red one first. If it beeps, do not plug in.',
    kinds: ['short', 'isolation'],
  },
  { title: 'Must beep', note: 'Each wire and rail connection.', kinds: ['beep'] },
  {
    title: 'The switch',
    note: 'Move the slider to the position named in the test. A is toward column 14, B toward column 16.',
    kinds: ['switch'],
  },
]

function Continuity() {
  const done = useStore((s) => tests.filter((t) => s.checks[t.id] === 'pass').length)
  return (
    <section id="check-continuity" aria-labelledby="continuity-title">
      <h2 id="continuity-title" className="text-xl font-bold">
        1. Power-off continuity
      </h2>
      <p className="text-sm text-slate-600">
        Supply unplugged, multimeter on beep. Tap a test to see where the probes go. {done} of{' '}
        {tests.length} passed.
      </p>
      {GROUPS.map((group) => (
        <div key={group.title} className="mt-3">
          <h3 className="text-sm font-bold">{group.title}</h3>
          <p className="mb-1.5 text-xs text-slate-600">{group.note}</p>
          <ul className="space-y-1.5 text-sm">
            {tests
              .filter((t) => group.kinds.includes(t.kind))
              .map((t) => (
                <ContinuityRow key={t.id} test={t} />
              ))}
          </ul>
        </div>
      ))}
    </section>
  )
}

function FunctionTests() {
  const highlighted = useStore((s) => s.highlightPin)
  const showPin = useStore((s) => s.showPin)
  return (
    <section id="check-function" aria-labelledby="function-title" className="mt-6">
      <h2 id="function-title" className="text-xl font-bold">
        2. Power-on function tests
      </h2>
      <p className="text-sm text-slate-600">
        Black meter probe on any ground rail hole. Tap a voltage to see which pin to measure.
      </p>
      <ul className="mt-2 space-y-2">
        {circuit.functionTests.map((t) => (
          <li key={t.id} data-testid={`test-${t.id}`} className="rounded-lg border border-slate-200 p-2 text-sm">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-bold">
                  {t.id}: LED should be {t.led}
                </p>
                <p>Light: {t.light}</p>
                <p>Switch: {t.switch}</p>
              </div>
              <PassFail id={t.id} label={`function test ${t.id}`} />
            </div>
            <div className="mt-1.5 grid grid-cols-2 gap-1">
              {Object.entries(t.expect).map(([pin, voltage]) => (
                <button
                  key={pin}
                  type="button"
                  aria-pressed={highlighted === pin}
                  aria-label={`Show ${pinText(pin)} in 3D, expected ${voltage}`}
                  onClick={() => showPin(highlighted === pin ? null : pin)}
                  className={`rounded border px-2 py-1 text-left text-xs ${highlighted === pin ? 'border-blue-700 bg-blue-50' : 'border-slate-200 hover:bg-slate-100'}`}
                >
                  <span className="font-mono font-bold">{pin}</span> {voltage}
                </button>
              ))}
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}

function Toggle<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: T | null
  options: { value: T; text: string }[]
  onChange: (v: T) => void
}) {
  return (
    <div role="group" aria-label={label} className="mt-2 flex items-center gap-2">
      <span className="w-14 text-sm font-semibold">{label}</span>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          aria-label={`${label}: ${o.text}`}
          onClick={() => onChange(o.value)}
          className={`rounded-md border px-3 py-1.5 text-sm font-semibold ${value === o.value ? 'border-slate-800 bg-slate-800 text-white' : 'border-slate-300 hover:bg-slate-100'}`}
        >
          {o.text}
        </button>
      ))}
    </div>
  )
}

function Simulation() {
  const active = useStore((s) => s.simActive)
  const light = useStore((s) => s.lightLevel)
  const position = useStore((s) => s.switchPos)
  const { simulateWith, stopSimulation } = useStore.getState()
  const result = simulate(circuit, light, position)
  const led = circuit.parts.find((p) => p.kind === 'led-5mm')!.label

  return (
    <section aria-labelledby="sim-title" className="mt-6" data-testid="simulation">
      <h2 id="sim-title" className="text-xl font-bold">
        3. Simulation
      </h2>
      <p className="text-sm text-slate-600">Try the finished circuit before you power yours.</p>
      <Toggle
        label="Light"
        value={light}
        options={[
          { value: 'bright', text: 'bright' },
          { value: 'dark', text: 'dark' },
        ]}
        onChange={(lightLevel) => simulateWith({ lightLevel })}
      />
      <Toggle
        label="Switch"
        value={position}
        options={[
          { value: 'A', text: 'A (override)' },
          { value: 'B', text: 'B (automatic)' },
        ]}
        onChange={(switchPos) => simulateWith({ switchPos })}
      />
      <p className="mt-3 text-base font-bold" role="status" data-testid="sim-result">
        {led}: {result.led ? 'ON' : 'OFF'}
      </p>
      {active ? (
        <button
          type="button"
          onClick={stopSimulation}
          aria-label="Stop showing the simulation in 3D"
          className="mt-1 text-sm font-semibold text-blue-700 underline"
        >
          Stop showing it in 3D
        </button>
      ) : (
        <button
          type="button"
          onClick={() => simulateWith({})}
          aria-label="Show the simulation in 3D"
          className="mt-1 text-sm font-semibold text-blue-700 underline"
        >
          Show it in 3D
        </button>
      )}
    </section>
  )
}

function Troubleshooting() {
  const failed = useStore((s) => Object.values(s.checks).includes('fail'))
  const goTo = useStore((s) => s.goTo)
  const setTab = useStore((s) => s.setTab)
  if (!failed) return null
  const open = (id: string) => {
    goTo(circuit.steps.findIndex((s) => s.id === id))
    setTab('step')
  }
  return (
    <section
      aria-labelledby="trouble-title"
      data-testid="troubleshooting"
      className="mt-6 rounded-lg border-2 border-amber-500 bg-amber-50 p-3"
    >
      <h2 id="trouble-title" className="text-lg font-bold text-amber-950">
        Something failed? Check these
      </h2>
      <table className="mt-2 w-full text-sm">
        <thead>
          <tr className="text-left text-xs">
            <th className="w-2/5 pb-1">Symptom</th>
            <th className="pb-1">Likely causes and steps to recheck</th>
          </tr>
        </thead>
        <tbody>
          {circuit.troubleshooting.map((row) => (
            <tr key={row.symptom} className="border-t border-amber-300 align-top">
              <th scope="row" className="py-2 pr-2 text-left font-semibold">
                {row.symptom}
              </th>
              <td className="py-2">
                <ul className="list-disc pl-4">
                  {row.likelyCauses.map((cause) => (
                    <li key={cause}>{cause}</li>
                  ))}
                </ul>
                <p className="mt-1 flex flex-wrap gap-1">
                  {row.steps.map((id) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => open(id)}
                      aria-label={`Go to step ${id}`}
                      className="rounded border border-amber-700 bg-white px-1.5 text-xs font-semibold hover:bg-amber-100"
                    >
                      {id}
                    </button>
                  ))}
                </p>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}

export function CheckTab() {
  const section = useStore((s) => s.checkSection)

  useEffect(() => {
    if (section) document.getElementById(`check-${section}`)?.scrollIntoView({ block: 'start' })
  }, [section])

  return (
    <div>
      <Troubleshooting />
      <Continuity />
      <FunctionTests />
      <Simulation />
    </div>
  )
}
