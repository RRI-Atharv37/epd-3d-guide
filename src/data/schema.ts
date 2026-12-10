import { z } from 'zod'

export const PART_KINDS = ['power-5v', 'dip14', 'ldr', 'resistor', 'slide-switch-spdt', 'led-5mm'] as const
export const WIRE_COLORS = ['red', 'black', 'yellow', 'purple'] as const
export const BAND_COLORS = ['black', 'brown', 'red', 'orange', 'gold'] as const
export const STEP_KINDS = ['info', 'check', 'part', 'wire'] as const
export const PHASES = [
  'prep',
  'chips',
  'power',
  'unused',
  'logic',
  'sensor',
  'switch',
  'output',
  'verify',
] as const
export const CAMERA_VIEWS = ['auto', 'top', 'iso', 'front'] as const

const PinSchema = z.strictObject({
  id: z.string().min(1),
  name: z.string().min(1),
  function: z.string().optional(),
})

const PartSchema = z.strictObject({
  id: z.string().min(1),
  kind: z.enum(PART_KINDS),
  label: z.string().min(1),
  value: z.string(),
  buy: z.string(),
  tinkercad: z.string(),
  offBoard: z.boolean().optional(),
  notchToward: z.string().optional(),
  polarized: z.boolean().optional(),
  bands: z.array(z.enum(BAND_COLORS)).length(4).optional(),
  positions: z.strictObject({ towardA: z.string(), towardB: z.string() }).optional(),
  pins: z.array(PinSchema).min(1),
  placement: z.record(z.string(), z.string()),
})

const WireSchema = z.strictObject({
  id: z.string().min(1),
  color: z.enum(WIRE_COLORS),
  from: z.string().min(1),
  to: z.string().min(1),
  purpose: z.string(),
})

const NetSchema = z.strictObject({
  id: z.string().min(1),
  name: z.string().min(1),
  nodes: z.array(z.string()).min(1),
})

const StepSchema = z.strictObject({
  id: z.string().regex(/^S\d{2}$/),
  kind: z.enum(STEP_KINDS),
  phase: z.enum(PHASES),
  camera: z.enum(CAMERA_VIEWS).optional(),
  target: z.string().optional(),
  title: z.string().min(1),
  instruction: z.string().min(1),
  detail: z.string(),
})

const FunctionTestSchema = z.strictObject({
  id: z.string().min(1),
  light: z.string(),
  switch: z.string(),
  led: z.enum(['ON', 'OFF']),
  expect: z.record(z.string(), z.string()),
})

export const CircuitSchema = z.strictObject({
  schemaVersion: z.literal(1),
  meta: z.strictObject({
    title: z.string(),
    course: z.string(),
    sourceOfTruth: z.string(),
    logic: z.string(),
    supplyVoltage: z.number(),
  }),
  board: z.strictObject({
    type: z.literal('breadboard-400'),
    columns: z.number().int().positive(),
    rowsTop: z.array(z.string()),
    rowsBottom: z.array(z.string()),
    rails: z.array(z.string()),
    railGapColumns: z.array(z.number().int()),
    orientation: z.string(),
    railNote: z.string(),
  }),
  parts: z.array(PartSchema),
  wires: z.array(WireSchema),
  nets: z.array(NetSchema),
  noConnect: z.array(z.string()),
  deviationsFromTinkercad: z.array(
    z.strictObject({ id: z.string(), what: z.string(), electricalChange: z.boolean() }),
  ),
  steps: z.array(StepSchema).min(1),
  functionTests: z.array(FunctionTestSchema),
  troubleshooting: z
    .array(
      z.strictObject({
        symptom: z.string().min(1),
        likelyCauses: z.array(z.string()).min(1),
        steps: z.array(z.string().regex(/^S\d{2}$/)).min(1),
      }),
    )
    .min(6),
})

export type Circuit = z.infer<typeof CircuitSchema>
export type Part = Circuit['parts'][number]
export type Wire = Circuit['wires'][number]
export type Step = Circuit['steps'][number]
export type Net = Circuit['nets'][number]
export type FunctionTest = Circuit['functionTests'][number]
export type PartKind = Part['kind']
export type WireColor = Wire['color']
export type BandColor = (typeof BAND_COLORS)[number]
export type Phase = (typeof PHASES)[number]
export type CameraView = (typeof CAMERA_VIEWS)[number]
/** A terminal hole ("f25"), a rail hole ("TOP+:28") or an off-board pin ("P1.+"). */
export type Endpoint = string
