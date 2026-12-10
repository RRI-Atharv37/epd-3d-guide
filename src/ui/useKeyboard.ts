/** ←/→ step, Home/End jump, G ghosts, 1-4 camera, Esc clears the selection. */
import { useEffect } from 'react'
import { circuit } from '../data/circuit'
import { useStore } from '../state/store'

export function useKeyboard(): void {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return
      const target = e.target as HTMLElement
      if (target.matches('input[type="text"], textarea, select, [contenteditable="true"]')) return
      const s = useStore.getState()
      const actions: Record<string, () => void> = {
        ArrowLeft: s.prev,
        ArrowRight: s.next,
        Home: () => s.goTo(0),
        End: () => s.goTo(circuit.steps.length - 1),
        g: s.toggleGhosts,
        G: s.toggleGhosts,
        '1': () => s.setCameraMode('auto'),
        '2': () => s.applyPreset('top'),
        '3': () => s.applyPreset('iso'),
        '4': () => s.applyPreset('front'),
        Escape: () => s.select(null),
      }
      const action = actions[e.key]
      if (!action) return
      e.preventDefault()
      action()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
}
