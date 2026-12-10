/** Shared materials and colour constants. Meshes never create their own materials. */
import {
  CanvasTexture,
  MeshStandardMaterial,
  SRGBColorSpace,
  type MeshStandardMaterialParameters,
} from 'three'
import type { BandColor, WireColor } from '../data/schema'

export const ACCENT = '#10B981'
export const SELECT = '#2563EB'
export const BACKGROUND = '#F1F5F9'
export const STRIP_TINT = '#86EFAC'

export const WIRE_HEX: Record<WireColor, string> = {
  red: '#E53935',
  black: '#212121',
  yellow: '#FDD835',
  purple: '#8E24AA',
}

export const BAND_HEX: Record<BandColor, string> = {
  black: '#111111',
  brown: '#6D4C41',
  red: '#D32F2F',
  orange: '#EF6C00',
  gold: '#C9A227',
}

/** One colour per reference net, used by the Connections tab and net highlighting. */
export const NET_HEX: Record<string, string> = {
  VCC: '#DC2626',
  GND: '#334155',
  SENSE: '#15803D',
  NOT_OUT: '#A16207',
  SW: '#7E22CE',
  OUT: '#C2410C',
  LED_A: '#BE185D',
}
export const netColor = (netId: string | null | undefined) => (netId && NET_HEX[netId]) || '#0E7490'

const SPECS = {
  board: { color: '#ECECEC', roughness: 0.85 },
  chip: { color: '#1E1E1E', roughness: 0.55 },
  chipNotch: { color: '#8C8C8C', roughness: 0.9 },
  chipDot: { color: '#D4D4D4', roughness: 0.6 },
  metal: { color: '#B0B0B0', metalness: 0.45, roughness: 0.35 },
  gold: { color: '#D4AF37', metalness: 0.45, roughness: 0.35 },
  resistorBody: { color: '#D9C08C', roughness: 0.6 },
  ldrBody: { color: '#E7D3B0', roughness: 0.5 },
  ldrFace: { color: '#FFFFFF', roughness: 0.4 },
  led: { color: '#D32F2F', roughness: 0.25, transparent: true, opacity: 0.85 },
  switchBody: { color: '#4B4F55', roughness: 0.5 },
  switchKnob: { color: '#D1D5DB', roughness: 0.5 },
  pcb: { color: '#2E7D32', roughness: 0.6 },
  usb: { color: '#CBD5E1', metalness: 0.5, roughness: 0.3 },
  'wire-red': { color: WIRE_HEX.red, roughness: 0.45 },
  'wire-black': { color: WIRE_HEX.black, roughness: 0.45 },
  'wire-yellow': { color: WIRE_HEX.yellow, roughness: 0.45 },
  'wire-purple': { color: WIRE_HEX.purple, roughness: 0.45 },
  'band-black': { color: BAND_HEX.black },
  'band-brown': { color: BAND_HEX.brown },
  'band-red': { color: BAND_HEX.red },
  'band-orange': { color: BAND_HEX.orange },
  'band-gold': { color: BAND_HEX.gold, metalness: 0.4, roughness: 0.35 },
} satisfies Record<string, MeshStandardMaterialParameters>

export type MaterialName = keyof typeof SPECS

/**
 * How an item is drawn:
 * normal, current (emissive pulse), ghost (15 % opacity), lit (simulated LED) or tint:#hex.
 */
export type Look = 'normal' | 'current' | 'ghost' | 'lit' | `tint:${string}`

const cache = new Map<string, MeshStandardMaterial>()
const pulsing = new Set<MeshStandardMaterial>()

let ldrTexture: CanvasTexture | undefined

/** The serpentine light-sensitive track on top of the LDR, drawn on a canvas. */
function ldrFaceTexture(): CanvasTexture {
  if (ldrTexture) return ldrTexture
  const size = 128
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const g = canvas.getContext('2d')!
  g.fillStyle = '#E7C48F'
  g.fillRect(0, 0, size, size)
  g.strokeStyle = '#B4531B'
  g.lineWidth = 9
  g.lineCap = 'round'
  g.lineJoin = 'round'
  g.beginPath()
  g.moveTo(30, 28)
  for (let row = 0; row < 5; row++) {
    const y = 28 + row * 18
    const [start, end] = row % 2 === 0 ? [30, 98] : [98, 30]
    g.lineTo(start, y)
    g.lineTo(end, y)
  }
  g.stroke()
  ldrTexture = new CanvasTexture(canvas)
  ldrTexture.colorSpace = SRGBColorSpace
  return ldrTexture
}

export function getMaterial(name: MaterialName, look: Look = 'normal'): MeshStandardMaterial {
  const key = `${name}|${look}`
  let material = cache.get(key)
  if (material) return material
  material = new MeshStandardMaterial(SPECS[name])
  if (name === 'ldrFace') material.map = ldrFaceTexture()
  if (look === 'current') {
    material.emissive.set(ACCENT)
    material.emissiveIntensity = 0
    pulsing.add(material)
  } else if (look === 'ghost') {
    material.transparent = true
    material.opacity = 0.15
    material.depthWrite = false
  } else if (look === 'lit') {
    material.emissive.set('#FF2A1A')
    material.emissiveIntensity = 1.6
    material.opacity = 0.95
  } else if (look.startsWith('tint:')) {
    material.emissive.set(look.slice(5))
    material.emissiveIntensity = 0.65
  }
  cache.set(key, material)
  return material
}

/** Pulse of the current item: 1.2 Hz, intensity 0 to 0.35. */
export function pulseCurrent(seconds: number, reducedMotion: boolean): void {
  const wave = reducedMotion ? 0.5 : 0.5 + 0.5 * Math.sin(seconds * Math.PI * 2 * 1.2)
  for (const m of pulsing) m.emissiveIntensity = 0.35 * wave
}
