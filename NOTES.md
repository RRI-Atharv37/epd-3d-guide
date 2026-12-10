# Decisions log

Choices made where SPEC.md was silent, ambiguous, or could not be followed literally.

## Milestone 1: scaffold, schema, validator

- **Extra packages beyond SPEC §2.**
  - `@types/node` 24.19.4 (dev): the tests and config files use Node APIs and `tsc --noEmit` checks them.
  - `@fontsource/roboto` 5.3.1 (OFL-1.1): drei `<Text>` downloads a font from a CDN unless it is given a local file, which would break acceptance criterion 8 (no external requests). Vite bundles the one `.woff` file we use.
- `npm install` had no peer conflicts.
- Added only the fields SPEC §4.2 allows to `data/circuit.json`: `steps[].phase` on all 40 steps. `steps[].camera` is left out everywhere, so every step uses the `auto` default.
- The TypeScript validator derives the "supply leads last, ground first" rule from the data (wires touching the `power-5v` part; the ground one is on net `GND`) instead of hard-coding `W26`, `W25` as the Python script does.

## Milestone 2: static 3D scene

- **Spec correction, chip position.** SPEC §5.2 centres a DIP on "the midpoint of pin 1 and pin 14 (x)", but those pins share a column (f25 / e25), which would put the body three columns off its holes. The chip is centred between pin 1 and pin 8 (diagonally opposite corners) instead; `tests/geometry.test.ts` checks it sits over its own pins.
- Wire insulation stops about 1 mm above each hole so the 4 mm metal end pin (Ø 0.6, thinner than the Ø 0.7 tube) is actually visible. The underlying curve is exactly as specified.
- Holes are drawn as dark insets on the surface (the board mesh is not cut). Column numbers, row letters, rail stripes and +/- signs are one canvas texture (one draw call, system font).
- With the specified sizes the LED rim (in f6/f5) overlaps the end of the 74HC32 body by under 1 mm. A real build needs the LED nudged slightly to the right; the holes are as in the data.

## Milestone 3: step engine

- No `<StrictMode>`: its double-run effects destroy the DOM roots drei `<Html>` creates, so labels vanish. Labels also wait until the canvas has connected its events, for the same reason.
- The off-board supply P1 has no install step, so it appears (as "done") from the first step that adds one of its leads (S35).
- Dots in the step bar are filled when the step is ticked done; the 3D state follows the current step number only.
- A preset button (Top / Iso / Front) switches the camera to free mode, so the next step does not immediately override the chosen view. "Auto" returns to following.
- Camera moves use `damp3` (smoothTime 0.35) as specified, blended into the target over the last 300 ms so they finish within 600 ms.
- Extra UI files beyond SPEC §3: `badges.tsx`, `phases.ts`, `CameraButtons.tsx`, `Tooltip.tsx`, `SelectionCard.tsx`, `circuit/stepState.ts`, `circuit/describe.ts`.

## Milestone 4: Parts, Connections, About

- Picking a part in the Parts tab draws it solid even if its install step has not come yet, so it can be seen.
- Net cards highlight on hover and keyboard focus; clicking the title keeps the highlight on (needed on touch screens).
- The About tab's numbers table and prose are written from SPEC §1; everything about parts, pins and deviations is read from the data.
- Tinkercad screenshots are bundled by Vite straight from `docs/tinkercad/` (no copies in the repo).
