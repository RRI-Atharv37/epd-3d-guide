/** Loads data/circuit.json: schema check, then electrical check. */
import raw from '../../data/circuit.json'
import { validateCircuit, type DerivedNet } from '../circuit/connectivity'
import { CircuitSchema, type Circuit } from './schema'

export type LoadResult =
  | { ok: true; circuit: Circuit; derivedNets: DerivedNet[] }
  | { ok: false; errors: string[] }

export function loadCircuit(input: unknown): LoadResult {
  const parsed = CircuitSchema.safeParse(input)
  if (!parsed.success) {
    return {
      ok: false,
      errors: parsed.error.issues.map((i) => `${i.path.join('.') || '(root)'}: ${i.message}`),
    }
  }
  const result = validateCircuit(parsed.data)
  if (!result.ok) return { ok: false, errors: result.errors }
  return { ok: true, circuit: parsed.data, derivedNets: result.derivedNets }
}

export const loaded = loadCircuit(raw)

// main.tsx only imports the app when `loaded.ok`, so these are always set where they are used.
export const circuit: Circuit = loaded.ok ? loaded.circuit : (undefined as unknown as Circuit)
export const derivedNets: DerivedNet[] = loaded.ok ? loaded.derivedNets : []
