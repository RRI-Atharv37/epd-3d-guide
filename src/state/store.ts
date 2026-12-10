import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { circuit } from '../data/circuit'

export type Selection = { type: 'part' | 'wire' | 'hole' | 'net'; id: string } | null
export type Tab = 'step' | 'parts' | 'connections' | 'check' | 'about'
export type CameraPreset = 'top' | 'iso' | 'front'
export type Hover = { type: 'part' | 'wire' | 'hole'; id: string; x: number; y: number } | null

interface Saved {
  stepIndex: number
  /** Steps the user has ticked as done (Next ticks the step it leaves). */
  completed: Record<string, boolean>
  checks: Record<string, 'pass' | 'fail' | undefined>
  showGhosts: boolean
  switchPos: 'A' | 'B'
  lightLevel: 'bright' | 'dark'
  /** Parts ticked "I have it". */
  have: Record<string, boolean>
}

interface Session {
  selection: Selection
  cameraMode: 'auto' | 'free'
  explode: boolean
  tab: Tab
  hover: Hover
  /** Net highlighted by hovering its card. */
  hoverNet: string | null
  /** A one-off camera move requested by a preset button. */
  preset: { view: CameraPreset; n: number } | null
  /** A part the camera should frame, chosen in the Parts tab. */
  focus: { id: string; n: number } | null
  /** Section of the Check tab to scroll to. */
  checkSection: 'continuity' | 'function' | null
}

interface Actions {
  next(): void
  prev(): void
  goTo(index: number): void
  toggleDone(stepId: string): void
  select(selection: Selection): void
  reset(): void
  focusPart(id: string): void
  setTab(tab: Tab): void
  openCheck(section: 'continuity' | 'function'): void
  setHover(hover: Hover): void
  setHoverNet(netId: string | null): void
  setCameraMode(mode: 'auto' | 'free'): void
  applyPreset(view: CameraPreset): void
  toggleGhosts(): void
  toggleExplode(): void
  toggleHave(partId: string): void
}

export type Store = Saved & Session & Actions

const initialSaved: Saved = {
  stepIndex: 0,
  completed: {},
  checks: {},
  showGhosts: false,
  switchPos: 'B',
  lightLevel: 'bright',
  have: {},
}

const initialSession: Session = {
  selection: null,
  cameraMode: 'auto',
  explode: false,
  tab: 'step',
  hover: null,
  hoverNet: null,
  preset: null,
  focus: null,
  checkSection: null,
}

const lastStep = circuit.steps.length - 1
const clampStep = (i: number) => (Number.isInteger(i) ? Math.min(lastStep, Math.max(0, i)) : 0)

/** Everything that changes when the step changes. */
const moveTo = (index: number) => ({
  stepIndex: clampStep(index),
  selection: null,
  hover: null,
  focus: null,
  explode: false,
})

export const useStore = create<Store>()(
  persist(
    (set) => ({
      ...initialSaved,
      ...initialSession,
      next: () =>
        set((s) => ({
          completed: { ...s.completed, [circuit.steps[s.stepIndex]!.id]: true },
          ...(s.stepIndex < lastStep ? moveTo(s.stepIndex + 1) : {}),
        })),
      prev: () => set((s) => (s.stepIndex > 0 ? moveTo(s.stepIndex - 1) : {})),
      goTo: (index) => set((s) => (clampStep(index) === s.stepIndex ? {} : moveTo(index))),
      toggleDone: (id) => set((s) => ({ completed: { ...s.completed, [id]: !s.completed[id] } })),
      select: (selection) => set({ selection }),
      reset: () => set({ ...initialSaved, ...initialSession }),
      focusPart: (id) =>
        set((s) => ({ selection: { type: 'part', id }, focus: { id, n: (s.focus?.n ?? 0) + 1 } })),
      setTab: (tab) => set({ tab, hoverNet: null, checkSection: null }),
      openCheck: (checkSection) => set({ tab: 'check', checkSection }),
      setHover: (hover) => set({ hover }),
      setHoverNet: (hoverNet) => set({ hoverNet }),
      setCameraMode: (cameraMode) => set({ cameraMode }),
      applyPreset: (view) =>
        set((s) => ({ cameraMode: 'free', preset: { view, n: (s.preset?.n ?? 0) + 1 } })),
      toggleGhosts: () => set((s) => ({ showGhosts: !s.showGhosts })),
      toggleExplode: () => set((s) => ({ explode: s.stepIndex === lastStep && !s.explode })),
      toggleHave: (id) => set((s) => ({ have: { ...s.have, [id]: !s.have[id] } })),
    }),
    {
      name: 'epd-guide-v1',
      partialize: (s): Saved => ({
        stepIndex: s.stepIndex,
        completed: s.completed,
        checks: s.checks,
        showGhosts: s.showGhosts,
        switchPos: s.switchPos,
        lightLevel: s.lightLevel,
        have: s.have,
      }),
      merge: (persisted, current) => {
        const saved = (persisted ?? {}) as Partial<Saved>
        return { ...current, ...saved, stepIndex: clampStep(saved.stepIndex ?? 0) }
      },
    },
  ),
)

export const useStep = () => useStore((s) => circuit.steps[s.stepIndex]!)
