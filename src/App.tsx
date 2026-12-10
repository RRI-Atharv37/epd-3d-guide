import { circuit } from './data/circuit'

export function App() {
  return (
    <main className="p-8">
      <h1 className="text-2xl font-bold">{circuit.meta.title}</h1>
      <p>
        {circuit.parts.length} parts, {circuit.wires.length} wires, {circuit.steps.length} steps.
      </p>
    </main>
  )
}
