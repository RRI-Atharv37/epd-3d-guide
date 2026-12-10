# EPD Night-Light: 3D Assembly Guide

An interactive 3D, step-by-step breadboard assembly manual for our EPD project "Epic Bojo": an automatic night-light with manual override (`LED = NOT(light) OR switch`), built from a 74HC04 + 74HC32.

## Run it
You need Node.js 22.12 or newer.
```
npm install
npm run dev
```
Then open http://localhost:5173.

Move between steps with the Next/Prev buttons or the keyboard: ←/→ step, Home/End first/last, G ghosts, 1-4 camera views, Esc clears the selection. A link such as `http://localhost:5173/#/step/S21` opens on that step. Progress is saved in the browser.

## Build it
```
npm run build
npm run preview
```
`build` writes a static site to `dist/`; `preview` serves it at http://localhost:4173. Opening `dist/index.html` straight from disk does not work.

## Test it
```
npm run verify                   # circuit checker + unit tests (needs Python 3)
npx playwright install chromium  # once
npm run e2e                      # builds, then walks all 40 steps in a browser
```
`e2e` needs port 4173 to be free. It saves a screenshot of every step in `test-results/steps/`.

## What's here
| File | What it is |
|---|---|
| `SPEC.md` | Full implementation specification for the app (stack, geometry, UI, tests, acceptance criteria) |
| `NOTES.md` | Decisions made while building, including where the app differs from the spec |
| `src/` | The app. It reads everything about the circuit from `data/circuit.json` |
| `data/circuit.json` | **Source of truth**: parts, every breadboard hole, 26 wires, reference netlist, 40 assembly steps, function tests |
| `tools/verify_circuit.py` | Independent checker: rebuilds connectivity from the breadboard layout and proves it equals the Tinkercad netlist |
| `docs/tinkercad/` | Screenshots of the professor-approved Tinkercad design |

## Edit the circuit data safely
1. Edit `data/circuit.json`. If you move a part lead or a wire end, also change the hole name in that step's `instruction` text.
2. Run `npm run verify`.
3. Commit only if it passes.

To run just the circuit checker:
```
python -I tools/verify_circuit.py
```
It must print `OK: built circuit matches the Tinkercad netlist exactly.`

`nets` and `noConnect` in the file are the reference taken from the approved Tinkercad schematic. If a check fails, fix the holes; do not change the reference to match. The app itself shows an error screen instead of a model when the data does not match.

## Parts to buy
74HC04, 74HC32 (both **74HC**, not 74LS), 5 mm LDR (GL5528), 10 kΩ and 220 Ω resistors (1/4 W), 5 mm red LED, mini SPDT slide switch (2.54 mm pin pitch), 400-point half-size breadboard, jumper wires (22 AWG solid), USB-C breakout with VBUS/GND pins + USB charger, multimeter.
