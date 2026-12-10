# EPD Night-Light: 3D Assembly Guide

An interactive 3D, step-by-step breadboard assembly manual for our EPD project "Epic Bojo": an automatic night-light with manual override (`LED = NOT(light) OR switch`), built from a 74HC04 + 74HC32.

**Status:** specification stage. The app is not built yet.

| File | What it is |
|---|---|
| `SPEC.md` | Full implementation specification for the app (stack, geometry, UI, tests, acceptance criteria) |
| `data/circuit.json` | **Source of truth**: parts, every breadboard hole, 26 wires, reference netlist, 40 assembly steps, function tests |
| `tools/verify_circuit.py` | Independent checker: rebuilds connectivity from the breadboard layout and proves it equals the Tinkercad netlist |
| `docs/tinkercad/` | Screenshots of the professor-approved Tinkercad design |

## Check the circuit data
```
python -I tools/verify_circuit.py
```
It must print `OK: built circuit matches the Tinkercad netlist exactly.` Run it after any edit to `data/circuit.json`.

## Parts to buy
74HC04, 74HC32 (both **74HC**, not 74LS), 5 mm LDR (GL5528), 10 kΩ and 220 Ω resistors (1/4 W), 5 mm red LED, mini SPDT slide switch (2.54 mm pin pitch), 400-point half-size breadboard, jumper wires (22 AWG solid), USB-C breakout with VBUS/GND pins + USB charger, multimeter.
