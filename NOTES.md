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

## Milestone 5: Check tab

- Added `troubleshooting[]` (8 rows) to `data/circuit.json`, and `simulate.ts` / `simulate.test.ts` per SPEC §9.4.
- **Switch continuity tests.** SPEC §9.2 names hole h15, but h15 already holds wire W23, and every probe hole must be free. The tests probe a free hole in the same strip (g15).
- "Skip tests that pass through P1" is done by ignoring the two supply leads when deciding which node pairs are connected.
- The simulation starts when you press a toggle (or "Show it in 3D") and stops when you leave the Check tab. While it runs the model shows the finished build, and step markers are hidden.
- The troubleshooting table appears at the top of the Check tab so it is not missed below ~30 tests; its step chips jump to the step.

## Milestone 6: animations, exploded view, mobile, keyboard, deep links

- "Skippable by pressing Next again": Next moves on immediately and the item that was animating jumps to its final position.
- A new wire draws from its `from` hole to its `to` hole; its far end pin appears when it arrives.
- The hash is updated with `replaceState`, so stepping through 40 steps does not fill the browser history. A deep link overrides the saved step.
- The exploded view uses a lower camera angle so the layers are visibly separated. The supply board stays put.
- Measured on the dev machine (Intel UHD, 1440×900, headless Chromium with GPU): 60 fps; 143 draw calls per frame at most, shadow pass included.

## Milestone 7: E2E, visual review, README

The e2e run also checks that no request leaves the app's own server.

### Manual visual review (SPEC §12.3)

Reviewed the screenshots of S04, S05, S21, S22, S26, S32 and S39 against `docs/tinkercad/` and the data.

| Step | Checked | Result |
|---|---|---|
| S04, S05 | Chip orientation: notch left, pin-1 dot bottom-left, pin-to-hole labels | Matches. The notch was almost invisible, so it is now grey, and the notch and dot no longer pulse with the highlight. |
| S21 | Yellow jumper i24 to i13 | Matches the data and Tinkercad. |
| S22 | LDR in g25 and g27, g26 empty | Matches. |
| S26 | Switch in c14-c16, slider toward column 16 (automatic) | Matches. Labels covered the switch body, so they are now higher. |
| S32 | LED long leg (anode) in f6, cathode in f5 | Matches. The default angle hid the legs, so this step now uses the front camera (`"camera": "front"` added to the step). |
| S39 | Finished model: 8 parts, 26 wires | Matches. |
