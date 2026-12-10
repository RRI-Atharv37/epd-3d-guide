export function ErrorScreen({ errors }: { errors: string[] }) {
  return (
    <main role="alert" className="mx-auto max-w-3xl p-8">
      <h1 className="text-2xl font-bold text-red-700">The circuit data has a problem</h1>
      <p className="mt-2 text-slate-800">
        The guide will not show a build that might be wired incorrectly. Fix{' '}
        <code className="rounded bg-slate-200 px-1">data/circuit.json</code>, then run{' '}
        <code className="rounded bg-slate-200 px-1">npm run verify</code>.
      </p>
      <ul className="mt-4 list-disc space-y-1 rounded-lg border border-red-300 bg-red-50 py-4 pl-8 pr-4 font-mono text-sm text-red-900">
        {errors.map((e, i) => (
          <li key={i}>{e}</li>
        ))}
      </ul>
    </main>
  )
}
