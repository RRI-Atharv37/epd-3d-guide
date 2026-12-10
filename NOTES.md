# Decisions log

Choices made where SPEC.md was silent, ambiguous, or could not be followed literally.

## Milestone 1: scaffold, schema, validator

- **Extra packages beyond SPEC §2.**
  - `@types/node` 24.19.4 (dev): the tests and config files use Node APIs and `tsc --noEmit` checks them.
  - `@fontsource/roboto` 5.3.1 (OFL-1.1): drei `<Text>` downloads a font from a CDN unless it is given a local file, which would break acceptance criterion 8 (no external requests). Vite bundles the one `.woff` file we use.
- `npm install` had no peer conflicts.
- Added only the fields SPEC §4.2 allows to `data/circuit.json`: `steps[].phase` on all 40 steps. `steps[].camera` is left out everywhere, so every step uses the `auto` default.
- The TypeScript validator derives the "supply leads last, ground first" rule from the data (wires touching the `power-5v` part; the ground one is on net `GND`) instead of hard-coding `W26`, `W25` as the Python script does.
