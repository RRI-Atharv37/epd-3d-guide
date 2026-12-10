# EPD Night-Light: Interactive 3D Assembly Guide, Implementation Specification

**Audience:** the implementing model (Claude Sonnet 5.5, medium/high effort).
**Status:** Phase 1 (analysis + stack) approved 2026-12-10. This document is Phase 2. Build exactly this; where something is not specified, choose the simplest option and note it in `NOTES.md`.

---

## 0. Ground rules (read first)

1. **`data/circuit.json` is the single source of truth.** Every part, hole, wire, net and step comes from it. Never hard-code a hole, pin, colour or step text in components. If the data looks wrong, **stop and report**: do not "fix" it in code.
2. **Electrical correctness beats looks.** The app must refuse to start (visible error screen) and the tests must fail if the circuit built from the data does not equal the reference netlist (§12).
3. `python -I tools/verify_circuit.py` is an independent reference check written during planning. Your TypeScript validator (§12) must agree with it. Both must pass before every commit.
4. No new runtime dependencies beyond §2 without a note in `NOTES.md` explaining why.
5. No downloaded 3D assets. All geometry is procedural (§5), so there is nothing to license.
6. The machine runs Windows Application Control: do **not** produce `.exe` files (no Electron, Tauri or pkg). It is a static web app.
7. Commit in small, working steps (§13).

---

## 1. What the circuit is (context for UI copy)

Automatic night-light with manual override. `LED = NOT(light) OR S1`.

- **R1 (LDR) + R2 (10 kΩ) divider → SENSE** (74HC04 pin 1). Bright light means low LDR resistance, so SENSE is high.
- **74HC04 gate 1** inverts SENSE, so dark gives a HIGH output: **NOT_OUT** → 74HC32 pin 1.
- **S1** puts +5 V (override ON) or GND (automatic) on **SW** → 74HC32 pin 2.
- **74HC32 gate 1** ORs the two → **OUT** (pin 3) → R3 220 Ω → red LED → GND.

Key numbers (from `tools/verify_circuit.py`; show them in the About tab):

| Quantity | Value |
|---|---|
| Supply | 5.0 V (USB) |
| 74HC input thresholds at 5 V | LOW below about 1.5 V, HIGH above about 3.5 V (interpolated from datasheet limits at 4.5 V and 6 V) |
| LED surely ON when the LDR is above | 23.3 kΩ (dark) |
| LED surely OFF when the LDR is below | 4.29 kΩ (bright) |
| Between those | undefined zone: the LED may flicker or glow dimly at dusk. This is normal for this design. |
| LED current | about 9.5 to 13.6 mA (74HC output abs. max 25 mA) |
| Total supply current | under about 20 mA |

**Optional upgrade note** (About tab only, not in the steps): a 74HC14 is pin-compatible with the 74HC04 and has Schmitt-trigger inputs that remove the dusk flicker. It is a design change, so check with the professor before using it.

**Deviations from Tinkercad** are listed in `circuit.json → deviationsFromTinkercad`. Show them in the About tab. DEV3 (unused inputs tied to GND) is the only electrical change.

---

## 2. Stack and exact versions

Node 24 (installed: v24.19.0). Pin exact versions (no `^`) in `package.json`:

| Package | Version | Kind |
|---|---|---|
| react, react-dom | 19.3.1 | dep |
| three | 0.187.0 | dep |
| @react-three/fiber | 9.8.2 | dep (peer: react `>=19 <19.4`, OK) |
| @react-three/drei | 10.7.9 | dep |
| maath | 0.10.8 | dep (easing) |
| zustand | 5.1.0 | dep |
| zod | 4.6.7 | dep |
| vite | 8.4.2 | dev |
| @vitejs/plugin-react | 6.3.1 | dev |
| typescript | 7.0.2 | dev |
| tailwindcss, @tailwindcss/vite | 4.3.5 | dev |
| vitest | 5.1.2 | dev |
| @playwright/test | 1.65.2 | dev |
| @types/react | 19.3.3 | dev |
| @types/react-dom | 19.3.0 | dev |
| @types/three | 0.187.0 | dev |

If `npm install` reports a peer conflict, resolve it by matching versions, never with `--force` or `--legacy-peer-deps`, and record what you did in `NOTES.md`.

---

## 3. Folder structure

```
epd-3d-guide/
  SPEC.md  README.md  NOTES.md (your decisions log)
  data/circuit.json            # source of truth (do not restructure; you may ADD fields)
  tools/verify_circuit.py      # reference checker (do not weaken)
  docs/tinkercad/*.png         # screenshots of the approved Tinkercad design
  index.html  package.json  vite.config.ts  tsconfig.json  playwright.config.ts
  src/
    main.tsx  App.tsx  index.css
    data/schema.ts             # zod schema + TS types
    data/circuit.ts            # import JSON, parse with zod, run validator, export typed Circuit
    circuit/geometry.ts        # hole/rail → 3D coordinates; board constants
    circuit/connectivity.ts    # union-find netlist builder + comparison (the validator)
    circuit/probes.ts          # continuity-test generator
    circuit/occupancy.ts       # which items occupy which hole, free-hole finder
    state/store.ts             # zustand store
    scene/Viewport.tsx         # <Canvas>, lights, controls, CameraRig
    scene/CameraRig.tsx
    scene/Breadboard.tsx
    scene/parts/Dip14.tsx  Resistor.tsx  Ldr.tsx  Led.tsx  SlideSwitch.tsx  UsbSupply.tsx
    scene/Wire.tsx
    scene/HoleMarkers.tsx      # rings + labels on target holes
    scene/StripHighlight.tsx   # tint of the 5-hole strip / rail a hole belongs to
    scene/materials.ts         # shared materials + colour constants
    scene/ItemVisual.tsx       # wraps a part/wire with its done/current/pending state
    ui/Header.tsx  StepBar.tsx  SidePanel.tsx
    ui/tabs/StepTab.tsx  PartsTab.tsx  ConnectionsTab.tsx  CheckTab.tsx  AboutTab.tsx
    ui/PinoutDiagram.tsx       # SVG DIP-14 pinout from data
    ui/ErrorScreen.tsx
  tests/connectivity.test.ts  geometry.test.ts  steps.test.ts  probes.test.ts
  e2e/walkthrough.spec.ts
```

---

## 4. Data model

`data/circuit.json` already exists and passes `tools/verify_circuit.py`. Read the entire file before writing code. Summary:

- **Endpoints** (strings) come in three forms:
  - **Terminal hole** `^[a-j](\d{1,2})$`, e.g. `f25`. Rows a–e form the top half, f–j the bottom half. Each column-half is one 5-hole **strip** (one electrical node).
  - **Rail hole** `^(TOP\+|TOP-|BOT\+|BOT-):(\d{1,2})$`, e.g. `TOP+:28`, meaning the rail hole nearest column 28. Each rail is one node. There are no rail holes at `board.railGapColumns`.
  - **Off-board pin** `P1.+`, `P1.-` (pins of an off-board part).
- `parts[]`: `id, kind, label, value, buy, tinkercad, pins[{id,name,function}], placement{pinId: hole}`, plus kind-specific fields: `notchToward` for dip14, `polarized`, `bands` for resistors, `positions` for the switch, `offBoard`.
- `wires[]`: `id, color, from, to, purpose`.
- `nets[]`: reference netlist `{id, name, nodes: ["U1.14", ...]}`. `noConnect[]` lists pins that must be electrically alone.
- `steps[]`: `id, kind ("info"|"check"|"part"|"wire"), title, instruction, detail, target?`. Show `instruction` verbatim as the main line and `detail` as secondary text.
- `functionTests[]`: power-on truth table with expected voltages.
- `deviationsFromTinkercad[]`.

### 4.1 Zod schema (`src/data/schema.ts`)
Write a strict zod schema mirroring the above (`.strict()` on objects; enums for `kind`, `color`, step `kind`). Export inferred types: `Circuit, Part, Wire, Step, Net, Endpoint`. Parse at startup. On failure, render `ErrorScreen` listing the zod issues.

### 4.2 Fields you may add (and only these)
- `steps[].camera?: "auto" | "top" | "iso" | "front"` (default `"auto"`)
- `steps[].phase: "prep" | "chips" | "power" | "unused" | "logic" | "sensor" | "switch" | "output" | "verify"`. Add it to every step using this mapping: S00–S02 prep, S03 power, S04–S05 chips, S06–S09 power, S10–S20 unused, S21 logic, S22–S25 sensor, S26–S30 switch, S31–S33 output, S34–S39 verify.

After adding them, re-run `python -I tools/verify_circuit.py` (it ignores unknown fields).

---

## 5. Geometry (all units mm; Y up)

### 5.1 Board coordinate system (`src/circuit/geometry.ts`)
The view matches the Tinkercad orientation: **column 30 at the left (−X), column 1 at the right (+X)**, rows a–e far from the default camera (−Z), f–j near (+Z).

```
PITCH = 2.54
BOARD = { width: 82.5, depth: 54.5, height: 8.5 }       // 400-tie-point half-size board (approximate outer size; pitch is exact)
TOP_Y = BOARD.height                                     // board top surface
colX(col)   = (15.5 - col) * PITCH                       // col 30 → -36.83, col 1 → +36.83
ROW_INDEX   = {a:0,b:1,c:2,d:3,e:4,f:7,g:8,h:9,i:10,j:11} // e→f spans the 7.62 mm centre channel
rowZ(row)   = (ROW_INDEX[row] - 5.5) * PITCH             // a → -13.97, j → +13.97; centre channel at z=0
RAIL_Z = { "TOP-": rowZ('a') - 6.35, "TOP+": rowZ('a') - 6.35 - PITCH,
           "BOT+": rowZ('j') + 6.35, "BOT-": rowZ('j') + 6.35 + PITCH }
railHoleExists(col) = !railGapColumns.includes(col)      // 25 holes per rail in groups of 5
holePos(endpoint) -> Vector3 at (x, TOP_Y, z)
```
Unit-test that these exact values hold (§12). The red rail stripe goes beside `TOP+` (outer edge) and beside `BOT+`; the blue/black stripe beside `TOP-` and `BOT-`. Print "+" and "−" glyphs at both ends of every rail, and column numbers 1–30 (every column) along both long edges, upright when seen from the default camera. Print row letters a–j at both short ends.

### 5.2 Part dimensions (visual approximations; electrical positions come from holes)
| Kind | Model |
|---|---|
| Breadboard | White-grey box (`#ECECEC`), rounded 1 mm. Holes are 1.0 × 1.0 mm dark squares (`#2B2B2B`), 0.4 mm recessed; use **InstancedMesh** for all holes. Centre channel 2.5 mm wide, 1 mm deep, along z=0. |
| dip14 | Body 19.3 (L, along X) × 6.35 (W) × 3.3 (H), colour `#1E1E1E`, 0.5 mm standoff above TOP_Y. Centre on the midpoint of pin 1 and pin 14 (x) at z=0. Semicircle notch r=1.0 at the end named by `notchToward`. Pin-1 dot (r=0.5) near pin 1. Laser text (`label` first word, e.g. "74HC04") on top, drei `<Text>`, light grey, 1.6 mm. 14 legs: 0.5 × 0.25 mm, from body edge out then down 3.5 mm into the hole. Legs are metallic `#B0B0B0`. |
| resistor | Lies flat. Body: capsule, length 6.3, Ø 2.4, colour `#D9C08C`, centred between its two holes, 2.0 mm above TOP_Y. Four colour bands from `bands` (Ø 2.45, 0.5 mm wide), spaced from the pin-1 end. Leads Ø 0.6 run horizontally from the body to above each hole, bend down 90°, and go 4 mm into the hole. |
| ldr | Disk Ø 5.1 × 2.0 mm, face up, 5.5 mm above TOP_Y, centred between its holes. Top face: orange-brown serpentine track (texture made procedurally on a canvas, or a few curved tubes). Leads Ø 0.5 go down into the holes. |
| led-5mm | Standing up between its holes. Flange cylinder Ø 5.8 × 1.0 at 3 mm above TOP_Y; body cylinder Ø 5.0 × 5.8; hemisphere dome r 2.5. Translucent red (`#D32F2F`, opacity 0.85, transmission optional). **Flat cut on the flange at the cathode (K) side.** Anode lead visibly longer above the board (draw a 1 mm kink). Emissive glow only in the function-test simulation (§9.4). |
| slide-switch-spdt | Body 8.6 (X) × 3.6 (Z) × 3.5 (H), dark grey, 0.5 mm above TOP_Y, centred on the COM pin. Actuator 1.5 × 1.5 × 2.0 on top. `position` state "A" or "B" shifts the actuator ±1.5 mm toward pin A or pin B. Three legs into the holes. |
| power-5v (P1) | Off-board. Small PCB 20 × 15 × 1.6 mm (green `#2E7D32`) at (x=-62, y=2, z=-8) with a USB-C receptacle (rounded box 9 × 3.3 × 7.5, silver) and two labelled header pins "VBUS"/"GND" at its +X edge. Its wire endpoints are those header pins. |
| wire | See §5.3. |

### 5.3 Wires (`scene/Wire.tsx`)
- Colours: `red #E53935, black #212121, yellow #FDD835, purple #8E24AA` (extend the colour map only if the data adds colours).
- Geometry: `TubeGeometry` (radius 0.35) along a `CatmullRomCurve3`. Points: start hole at TOP_Y−4 (inside the hole), straight up to TOP_Y+1, an arc whose apex height is `clamp(1.5 + 0.12·L, 2, 9)` mm above the board (L = horizontal distance), then down to TOP_Y+1 above the end hole and into it. Wires that cross the centre channel (e15→f15) use the same rule.
- End pins: 4 mm metallic cylinders (Ø 0.6) at each hole end, so it is clear the wire is *inserted*.
- **Collision rule:** wire arcs must not pass through chip bodies. If the straight-line arc intersects a dip14 bounding box (expand by 1 mm), raise the apex to chip top + 2 mm. Unit-test that no wire curve sample lies inside a chip box.

---

## 6. Application state (`src/state/store.ts`, zustand + `persist` to localStorage key `epd-guide-v1`)

```ts
stepIndex: number                // 0..steps.length-1
completed: Record<stepId, boolean>     // user ticks "done" (Next also marks the current step done)
checks: Record<testId, 'pass'|'fail'|undefined>
selection: { type:'part'|'wire'|'hole'|'net', id:string } | null
showGhosts: boolean              // pending items at 15 % opacity (default false)
cameraMode: 'auto'|'free'        // auto = follow steps
explode: boolean                 // final view exploded
switchPos: 'A'|'B'               // for the visual + simulation
lightLevel: 'bright'|'dark'      // simulation toggle in the Check tab
actions: next(), prev(), goTo(i), toggleDone(id), select(sel), reset()
```
Derived (selector): for every item (part/wire), its **state** is `done` if its step index < `stepIndex`, `current` if it equals `stepIndex`, otherwise `pending`. For `info`/`check` steps nothing is `current`. The derivation must be a pure function in `circuit/` with unit tests.

---

## 7. Layout and UI

Desktop (≥ 1024 px):
```
┌ Header: title · progress "Step 12 / 40 · 30 %" · [Reset] ─────────────────────────┐
│ 3D viewport (flex 1)                                  │ Side panel 400 px (tabs)   │
│  overlay top-left: camera buttons [Auto][Top][Iso]    │ Step | Parts | Connections │
│  [Front] [Ghosts ☐] [Exploded ☐ (last step only)]     │ Check | About              │
├────────────────────────────────────────────────────────┴───────────────────────────┤
│ StepBar: [◀ Prev]  phase-grouped dots (coloured by phase, filled = done)  [Next ▶]  │
└─────────────────────────────────────────────────────────────────────────────────────┘
```
Mobile (< 1024 px): viewport on top (55 vh), panel below, StepBar fixed at the bottom. Tabs become a horizontal scroll strip.

Keyboard: `←`/`→` prev/next, `Home`/`End`, `G` ghosts, `1`–`4` camera presets, `Esc` clears selection. Every control is reachable by keyboard with a visible focus ring; buttons have `aria-label`s.

Style: Tailwind. Neutral light theme (slate-50 background, white panels, slate-800 text). Accent: emerald for "current", slate-400 for "done" text, and the wire's own colour in chips/badges. Font: system UI stack. No dark mode needed.

### 7.1 Step tab (default)
- Phase badge, step number, `title` (large), `instruction` (18 px, bold), `detail` (normal).
- **"Where it goes" table** for part/wire steps, built from data:
  - For wires: row "From" and row "To". Each shows the endpoint (`f25` / `TOP+ rail · col 25` / `P1 VBUS`), what else is electrically on that hole's strip (e.g. "same strip as U1 pin 14 · VCC"), and the net name.
  - For parts: one row per pin: pin name → hole → net.
- Polarity callout box (amber) for: dip14 (notch direction + pin 1), LED (long leg = anode → f6), switch (which side = override ON).
- `[✓ Mark done & next]` primary button.
- For `check` steps: an inline link that opens the Check tab at the relevant section.

### 7.2 Parts tab
Checklist from `parts`: checkbox ("I have it"), label, value, `buy` text, a small 3D-less icon (coloured dot by kind), resistor colour bands as coloured chips. Below the parts: "Also needed: jumper wire kit (22 AWG solid core or pre-cut), multimeter with continuity beep, USB charger or port." Clicking a part selects it in 3D and the camera frames it (if cameraMode=auto).

### 7.3 Connections tab
One card per net (`nets`), titled by name and colour-coded. It lists every pin (`U1.14 · 74HC04 pin 14 VCC`) and every hole or rail on the net, plus the wires that form it. Hovering a card highlights the whole net in 3D (all its strips, rail and wires tinted). Below: a "No-connect pins" list. Then `PinoutDiagram` for U1 and U2: an SVG DIP-14 with the notch on the left, pins numbered counter-clockwise, used pins coloured by net, unused inputs marked "→ GND", unused outputs "open".

### 7.4 Check tab
Three sections:
1. **Power-off continuity** (§9.2): a list of tests. Each test has two probe points (hole labels) and the expected result: "beep" or "NO beep". Each has Pass/Fail buttons. Clicking a test shows two probe markers in 3D (red and black cones above the holes).
2. **Power-on function tests** (`functionTests`): table rows T1–T4 with light, switch, expected LED and expected voltages. Each has Pass/Fail buttons. Clicking a voltage cell highlights the pin in 3D.
3. **Simulation:** toggles "Light: bright/dark" and "Switch: A/B". The 3D LED glows (emissive + small point light) according to `LED = !dark ? switchA : true`, computed by a tiny evaluator in `circuit/` that walks nets: SENSE high when bright; NOT_OUT = !SENSE; OUT = NOT_OUT || SW. The switch actuator moves. A chip pin label shows HIGH/LOW for U1.1, U1.2, U2.1, U2.2, U2.3.

**Troubleshooting** (shown when any test is marked Fail): a static table mapping symptoms to the steps to recheck. Examples: "LED never lights" → S31–S33, S08–S09, S36. "LED always on" → S26–S30 (switch at A?) and S21–S25. "Chip warm" → S04/S05 orientation and S06–S09. Write this table into `circuit.json` as a new field `troubleshooting[]` (allowed addition): `{symptom, likelyCauses, steps[]}`, with at least 6 entries.

### 7.5 About tab
Intuition first, then the formal view:
1. "What it does" in three sentences.
2. Signal-flow diagram (SVG): LDR divider → inverter → OR ← switch → LED.
3. Per-part "purpose" cards (use `pins[].function` and `parts[].label`).
4. Numbers table from §1, the 74HC14 note, and `deviationsFromTinkercad`.
5. Links to `docs/tinkercad/*.png` (open in a new tab).

---

## 8. 3D scene behaviour

- **Canvas:** `dpr=[1,2]`, `shadows`, soft directional light from upper left plus hemisphere light; ground plane with a subtle shadow catcher; background `#F1F5F9`.
- **Controls:** drei `OrbitControls`. Damping on, minDistance 40, maxDistance 300, maxPolarAngle 85°, target at the board centre. Any user drag switches `cameraMode` to `free`; the "Auto" button returns to `auto`.
- **CameraRig (auto mode):** on step change, frame the current item's bounding box plus its target holes. Padding 1.6×. View direction from `step.camera`; for `auto`, pick iso (azimuth −25°, elevation 50°) unless every target hole is in rows a–b or TOP rails (then elevation 65°). Ease position and target with `maath/easing.damp3` (smoothTime 0.35). Info/check steps frame the whole board.
- **Item visual states (`ItemVisual`):**
  - `done`: normal materials.
  - `current`: normal materials, drei `<Outlines>` emerald `#10B981` thickness 2, and an emissive pulse (sin, 1.2 Hz, intensity 0→0.35). **Insert animation:** the part or wire starts 12 mm above its final position and eases down over 600 ms (wires: animate the tube's drawRange from 0 to full over 700 ms instead). Replays when the step is re-entered. Respect `prefers-reduced-motion` (no animation, just appear).
  - `pending`: hidden, or 15 % opacity when `showGhosts`.
- **HoleMarkers:** for the current step, a torus ring (r 1.3, emerald) floating 0.3 mm above each target hole, plus a drei `<Html>` label (`f25 · U1 pin 1 (1A)`, white pill, 12 px, `occlude` off, always facing the camera). Rail endpoints get the label `TOP+ rail (+5 V) · col 25`.
- **StripHighlight:** for each target hole, tint the other holes of the same 5-hole strip (or the whole rail line) light green. This teaches that the strip is one node.
- **Hover:** raycast parts, wires and holes. The tooltip shows: hole id, the strip's net (if any), and the occupant (`U2 pin 3 · 1Y · OUT`). Hover never changes the step.
- **Click:** selects. The selected item gets a blue outline and its info appears in a floating card in the viewport corner (label, value, pins → holes → nets, purpose).
- **Exploded view** (only enabled on the last step): parts move up by `+15 mm × layer` (chips layer 1, discrete parts layer 2, wires layer 3), eased.
- **Performance:** at most ~200 draw calls. Use instancing for holes and leg geometry; share materials (`materials.ts`). Target 60 fps on an integrated GPU at 1080p.

---

## 9. Logic modules (pure TypeScript, fully unit-tested)

### 9.1 `connectivity.ts`
Port `tools/verify_circuit.py` exactly: endpoint → node (strip `col+half` / rail / off-board pin), union-find over part placements and wires, derive pin groups, compare them with `nets` + `noConnect`, check hole collisions, DIP geometry, rail gaps, no-connect strips empty, and that each part/wire is installed in exactly one step, with the supply leads last (ground first). Return `{ ok, errors[], derivedNets }`. `src/data/circuit.ts` runs it at startup; if `!ok`, render `ErrorScreen` with the errors (the app must not show a misleading build).

### 9.2 `probes.ts`: continuity tests
- **Beep tests (positive):** for each net, take its distinct physical nodes (strips and rails, excluding off-board pins). Order them as their items appear in the steps. Generate tests between consecutive nodes, probing a **free hole** in each strip (the first unoccupied hole in order b,c,d,a,e for the top half and g,h,i,f,j for the bottom half; for rails, the rail hole nearest the item). Skip VCC/GND tests that pass through P1 (not yet installed at S34). The bridge W01 means `TOP-` and `BOT-` must beep.
- **Isolation tests (must NOT beep):** VCC rail vs GND rail (TOP+ vs BOT-) **first, highlighted red "Short-circuit check"**, plus TOP+ vs TOP-, SENSE vs GND, OUT vs GND, NOT_OUT vs VCC.
- **Switch tests:** slider at A means SW strip (h15) beeps to TOP+; slider at B means h15 beeps to BOT-.
- Unit-test: every probe hole is unoccupied; every beep pair is in the same derived net; every isolation pair is in different nets.

### 9.3 `occupancy.ts`
Map hole → occupant (`U1.1`, `W17`) and `freeHoles(stripOrRail)`.

### 9.4 `simulate.ts`
`simulate(light, switchPos) → { SENSE, NOT_OUT, SW, OUT, led }` as booleans, derived from the 4 function tests. Unit-test that it reproduces `functionTests` (T1 LED OFF, T2–T4 ON).

---

## 10. Interaction and animation requirements (summary checklist)
- Prev/Next, dot click, keyboard and URL hash `#/step/S21` all navigate (hash updates on navigation; deep links work).
- Going backward un-places later items visually (state derives from `stepIndex`).
- Completed vs pending is always visually distinct (outline + opacity + dot fill).
- Insert animations ≤ 700 ms, skippable by pressing Next again (jump to the end state).
- Camera transitions ≤ 600 ms and never fight the user (free mode is sticky until "Auto").

---

## 11. Accessibility and copy
- All step text comes from the data, verbatim. UI chrome copy is short and casual-friendly.
- Colour is never the only signal: wires are also named by colour word in text ("Yellow jumper"), and states also differ in outline and opacity.
- Labels ≥ 12 px, contrast AA.

---

## 12. Validation and testing

### 12.1 Unit tests (vitest), all must pass
- `connectivity.test.ts`: the real data → `ok: true`, and the derived nets equal the reference exactly. **Mutation tests:** clone the data and (a) move W17's `from` to `i23`, (b) move R3 pin 2 to `h7`, (c) delete W13, (d) put two parts in one hole, (e) use rail column 24. Each must produce `ok:false` with a specific error.
- `geometry.test.ts`: `colX(30) = -36.83`, `colX(1) = 36.83`, `rowZ('a') = -13.97`, `rowZ('j') = 13.97`, `rowZ('f') - rowZ('e') = 7.62` (±1e-9). Every endpoint in the data maps to a finite position. No wire sample point is inside a chip box.
- `steps.test.ts`: item-state derivation; every part/wire is installed in exactly one step; step ids are unique and sequential; every step has a `phase`.
- `probes.test.ts` and `simulate.test.ts` as described in §9.
- A test that shells out to `python -I tools/verify_circuit.py` and expects exit 0 (skip with a clear message if python is absent).

### 12.2 E2E (Playwright, Chromium only)
- Start the preview server. Load the app: no console errors, and the canvas renders a non-blank frame.
- Walk all 40 steps with the Next button. On each step, assert the panel shows that step's `instruction` text, and save a screenshot to `test-results/steps/<id>.png`.
- At S21, assert that hole labels `i24` and `i13` are visible in the DOM (`<Html>` labels).
- Mobile viewport 390×844: the StepBar is visible and the Next button works.
- Deep link `#/step/S32` opens on the LED step.

### 12.3 Manual visual review (do it, then note it in NOTES.md)
Open the screenshots of S04, S05, S21, S22, S26, S32 and S39. Compare chip orientation, LED polarity and switch position against `docs/tinkercad/` and the data. Fix anything that looks electrically misleading.

---

## 13. Build, run, deploy

`package.json` scripts:
```
"dev": "vite",
"build": "tsc --noEmit && vite build",
"preview": "vite preview --port 4173",
"test": "vitest run",
"e2e": "playwright test",
"verify": "python -I tools/verify_circuit.py && vitest run"
```
- `vite.config.ts`: `base: './'`, plugins react + tailwind. JSON import of `../data/circuit.json` is allowed via `server.fs.allow` (or move the import path accordingly, but **do not copy the file**).
- Run locally: `npm install` → `npm run dev`, then open http://localhost:5173.
- Production: `npm run build` → `dist/` (static). Serve it with `npm run preview`. Opening `dist/index.html` straight from disk is not supported (module scripts are blocked on file://).
- Git: `.gitignore` covers `node_modules/ dist/ test-results/ playwright-report/`. Commit after each milestone below with a clear message; run `npm run verify` before each commit.

### Milestones (commit after each)
1. Scaffold + schema + connectivity validator + unit tests green.
2. Static 3D scene: board, all parts and all wires at final positions (no steps). Visually check against the Tinkercad screenshots.
3. Step engine: state derivation, StepBar, Step tab, camera rig, highlights, hole markers, strip highlight.
4. Parts / Connections / About tabs + pinout diagram.
5. Check tab: probes, function tests, simulation, troubleshooting.
6. Animations, exploded view, mobile layout, keyboard, deep links.
7. E2E + visual review + README run instructions.

---

## 14. Acceptance criteria (all must be true)
1. `npm run verify`, `npm run build` and `npm run e2e` all pass on a clean clone.
2. The 3D model shows exactly 8 parts and 26 wires at the holes in `circuit.json`. No item sits anywhere the data doesn't say. Chips' notches face the columns named in `notchToward`. The LED's long leg is in f6.
3. Stepping S00→S39 shows one action per step, with the current item highlighted, target holes ringed and labelled, and the strip tinted. Back/forward works, and done/pending are distinct.
4. Every step's panel shows the "Where it goes" table with nets that match the data.
5. The Check tab lists the short-circuit isolation test first. Every generated probe hole is free, and the simulation reproduces T1–T4.
6. Breaking the data (any mutation in §12.1) makes the app show the ErrorScreen instead of a model.
7. Works in current Chrome/Edge on desktop and a 390 px phone; at least 50 fps on the dev machine.
8. No runtime network requests besides the app's own files (fonts included: system stack only).
9. README explains install, run, build, and how to edit the circuit data safely (edit JSON → `npm run verify`).
