import { RoundedBox, Text } from '@react-three/drei'
import { POWER_BOARD, powerPinPos } from '../../circuit/geometry'
import type { Part } from '../../data/schema'
import { FONT_URL } from '../font'
import { ItemOutline, useLook } from '../ItemVisual'

const USB = { x: 7.5, y: 3.3, z: 9 }

export function UsbSupply({ part }: { part: Part }) {
  const { mesh, ghost } = useLook()
  const b = POWER_BOARD
  const top = b.y + b.thickness / 2

  return (
    <group>
      <mesh {...mesh('pcb')} position={[b.x, b.y, b.z]}>
        <boxGeometry args={[b.width, b.thickness, b.depth]} />
        <ItemOutline />
      </mesh>
      <RoundedBox
        args={[USB.x, USB.y, USB.z]}
        radius={1}
        position={[b.x - b.width / 2 + USB.x / 2 - 1, top + USB.y / 2, b.z]}
        {...mesh('usb')}
      />
      {part.pins.map((pin) => {
        const tip = powerPinPos(part.id, pin.id)
        return (
          <group key={pin.id}>
            <mesh {...mesh('gold')} position={[tip.x, (tip.y + top) / 2, tip.z]}>
              <boxGeometry args={[0.8, tip.y - top, 0.8]} />
            </mesh>
            <Text
              font={FONT_URL}
              fontSize={2}
              color="#FFFFFF"
              fillOpacity={ghost ? 0.15 : 1}
              anchorX="right"
              anchorY="middle"
              position={[tip.x - 3, top + 0.05, tip.z]}
              rotation={[-Math.PI / 2, 0, 0]}
            >
              {pin.name.split(' ')[0]}
            </Text>
          </group>
        )
      })}
    </group>
  )
}
