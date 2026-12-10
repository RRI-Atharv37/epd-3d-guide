/** Every part and wire in the data, each at the holes the data gives. */
import { circuit } from '../data/circuit'
import type { Part } from '../data/schema'
import { Dip14 } from './parts/Dip14'
import { Ldr } from './parts/Ldr'
import { Led } from './parts/Led'
import { Resistor } from './parts/Resistor'
import { SlideSwitch } from './parts/SlideSwitch'
import { UsbSupply } from './parts/UsbSupply'
import { Wire } from './Wire'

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
      return <SlideSwitch part={part} position="B" />
    case 'power-5v':
      return <UsbSupply part={part} />
  }
}

export function Items() {
  return (
    <group>
      {circuit.parts.map((part) => (
        <PartModel key={part.id} part={part} />
      ))}
      {circuit.wires.map((wire) => (
        <Wire key={wire.id} wire={wire} />
      ))}
    </group>
  )
}
