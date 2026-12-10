import { circuit } from '../data/circuit'
import { useStore, type CameraPreset } from '../state/store'

const PRESETS: { view: CameraPreset; label: string; key: string }[] = [
  { view: 'top', label: 'Top', key: '2' },
  { view: 'iso', label: 'Iso', key: '3' },
  { view: 'front', label: 'Front', key: '4' },
]

const button = 'rounded-md border px-2.5 py-1 text-xs font-semibold shadow-sm'
const idle = 'border-slate-300 bg-white text-slate-800 hover:bg-slate-100'
const pressed = 'border-emerald-700 bg-emerald-700 text-white'

export function CameraButtons() {
  const mode = useStore((s) => s.cameraMode)
  const ghosts = useStore((s) => s.showGhosts)
  const lastStep = useStore((s) => s.stepIndex === circuit.steps.length - 1)
  const exploded = useStore((s) => s.explode)
  const { setCameraMode, applyPreset, toggleGhosts, toggleExplode } = useStore.getState()

  return (
    <div className="absolute left-2 top-2 z-30 flex flex-wrap items-center gap-1.5">
      <button
        type="button"
        onClick={() => setCameraMode('auto')}
        aria-pressed={mode === 'auto'}
        aria-label="Camera follows the steps (key 1)"
        className={`${button} ${mode === 'auto' ? pressed : idle}`}
      >
        Auto
      </button>
      {PRESETS.map((p) => (
        <button
          key={p.view}
          type="button"
          onClick={() => applyPreset(p.view)}
          aria-label={`${p.label} view (key ${p.key})`}
          className={`${button} ${idle}`}
        >
          {p.label}
        </button>
      ))}
      <label className={`${button} ${idle} flex cursor-pointer items-center gap-1`}>
        <input
          type="checkbox"
          checked={ghosts}
          onChange={toggleGhosts}
          aria-label="Show faint outlines of parts not placed yet (key G)"
          className="accent-emerald-600"
        />
        Ghosts
      </label>
      {lastStep && (
        <label className={`${button} ${idle} flex cursor-pointer items-center gap-1`}>
          <input
            type="checkbox"
            checked={exploded}
            onChange={toggleExplode}
            aria-label="Exploded view"
            className="accent-emerald-600"
          />
          Exploded
        </label>
      )}
    </div>
  )
}
