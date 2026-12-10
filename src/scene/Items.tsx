/** Every part and wire in the data, each at the holes the data gives. */
import { circuit } from '../data/circuit'
import type { Part } from '../data/schema'
import { useStore } from '../state/store'
import { ItemVisual } from './ItemVisual'
import { Dip14 } from './parts/Dip14'
import { Ldr } from './parts/Ldr'
import { Led } from './parts/Led'
import { Resistor } from './parts/Resistor'
import { SlideSwitch } from './parts/SlideSwitch'
import { UsbSupply } from './parts/UsbSupply'
import { Wire } from './Wire'

function Switch({ part }: { part: Part }) {
  const position = useStore((s) => s.switchPos)
  return <SlideSwitch part={part} position={position} />
}

function PartModel({ part }: { part: Part }) {
  switch (part.kind) {
    case 'dip14':
      return <Dip14 part={part} />
    case 'resistor':
      return <Resistor part={part} />
    case 'ldr':
      return <Ldr part={part} />
    case 'led-5mm':
      return <Led part={part} />
    case 'slide-switch-spdt':
      return <Switch part={part} />
    case 'power-5v':
      return <UsbSupply part={part} />
  }
}

export function Items() {
  return (
    <group>
      {circuit.parts.map((part) => (
        <ItemVisual key={part.id} id={part.id} type="part">
          <PartModel part={part} />
        </ItemVisual>
      ))}
      {circuit.wires.map((wire) => (
        <ItemVisual key={wire.id} id={wire.id} type="wire">
          <Wire wire={wire} />
        </ItemVisual>
      ))}
    </group>
  )
}
