import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const root = fileURLToPath(new URL('..', import.meta.url))
const hasPython = spawnSync('python', ['--version']).status === 0
if (!hasPython) console.warn('Skipping the Python reference check: `python` was not found on PATH.')

describe('tools/verify_circuit.py', () => {
  it.skipIf(!hasPython)('agrees that the circuit is correct', () => {
    const run = spawnSync('python', ['-I', 'tools/verify_circuit.py'], {
      cwd: root,
      encoding: 'utf8',
    })
    expect(run.status, run.stdout + run.stderr).toBe(0)
  })
})
