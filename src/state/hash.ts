/** Keeps the URL hash (#/step/S21) and the current step in step with each other. */
import { circuit } from '../data/circuit'
import { useStore } from './store'

function stepFromHash(): number {
  const id = /^#\/step\/(S\d{2})$/.exec(window.location.hash)?.[1]
  return circuit.steps.findIndex((s) => s.id === id)
}

function writeHash(index: number): void {
  const hash = `#/step/${circuit.steps[index]!.id}`
  if (window.location.hash !== hash) window.history.replaceState(null, '', hash)
}

export function startHashSync(): void {
  const follow = () => {
    const index = stepFromHash()
    if (index >= 0) useStore.getState().goTo(index)
  }
  follow() // a deep link wins over the saved step
  writeHash(useStore.getState().stepIndex)
  useStore.subscribe((state, previous) => {
    if (state.stepIndex !== previous.stepIndex) writeHash(state.stepIndex)
  })
  window.addEventListener('hashchange', follow)
}
