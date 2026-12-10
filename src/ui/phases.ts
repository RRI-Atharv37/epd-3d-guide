import type { Phase } from '../data/schema'

/** Colours are dark enough for white text (AA). */
export const PHASE_INFO: Record<Phase, { label: string; colour: string }> = {
  prep: { label: 'Get ready', colour: '#475569' },
  chips: { label: 'Chips', colour: '#0F766E' },
  power: { label: 'Power', colour: '#B91C1C' },
  unused: { label: 'Unused inputs', colour: '#1E293B' },
  logic: { label: 'Logic link', colour: '#854D0E' },
  sensor: { label: 'Light sensor', colour: '#15803D' },
  switch: { label: 'Override switch', colour: '#7E22CE' },
  output: { label: 'LED output', colour: '#C2410C' },
  verify: { label: 'Check and power', colour: '#1D4ED8' },
}
