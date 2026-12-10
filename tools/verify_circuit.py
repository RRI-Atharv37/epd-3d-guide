"""Independent check of data/circuit.json (stdlib only).

Rebuilds electrical connectivity from breadboard geometry (5-hole strips, rails),
part placements and wires, then compares it with the reference netlist taken from
the Tinkercad schematic. Also checks hole collisions, step coverage and that every
step's text names the holes it uses. Exits non-zero on any mismatch.

Run:  python -I tools/verify_circuit.py
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
data = json.loads((ROOT / "data" / "circuit.json").read_text(encoding="utf-8"))
errors: list[str] = []
board = data["board"]
COLS = board["columns"]
TOP = board["rowsTop"]
BOT = board["rowsBottom"]
RAILS = set(board["rails"])
GAPS = set(board["railGapColumns"])
HOLE_RE = re.compile(r"^([a-j])([0-9]{1,2})$")
RAIL_RE = re.compile(r"^(TOP\+|TOP-|BOT\+|BOT-):([0-9]{1,2})$")
PIN_RE = re.compile(r"^([A-Z][0-9])\.(.+)$")

parts = {p["id"]: p for p in data["parts"]}


def node_of(endpoint: str) -> str:
    """Electrical node an endpoint belongs to (before wires)."""
    m = HOLE_RE.match(endpoint)
    if m:
        row, col = m.group(1), int(m.group(2))
        if not 1 <= col <= COLS:
            errors.append(f"hole {endpoint}: column out of range")
        half = "T" if row in TOP else "B"
        return f"strip:{col}{half}"
    m = RAIL_RE.match(endpoint)
    if m:
        col = int(m.group(2))
        if col in GAPS or not 1 <= col <= COLS:
            errors.append(f"rail endpoint {endpoint}: no rail hole at column {col}")
        return f"rail:{m.group(1)}"
    m = PIN_RE.match(endpoint)
    if m and m.group(1) in parts:
        return f"pin:{endpoint}"
    errors.append(f"bad endpoint {endpoint!r}")
    return f"bad:{endpoint}"


# ---- union-find -------------------------------------------------------------
parent: dict[str, str] = {}


def find(x: str) -> str:
    parent.setdefault(x, x)
    while parent[x] != x:
        parent[x] = parent[parent[x]]
        x = parent[x]
    return x


def union(a: str, b: str) -> None:
    parent[find(a)] = find(b)


# ---- occupancy + placement ----------------------------------------------------
occupied: dict[str, str] = {}


def occupy(spot: str, who: str) -> None:
    if spot in occupied:
        errors.append(f"collision at {spot}: {occupied[spot]} and {who}")
    occupied[spot] = who


all_pins: set[str] = set()
for p in data["parts"]:
    pin_ids = [q["id"] for q in p["pins"]]
    for pid in pin_ids:
        all_pins.add(f"{p['id']}.{pid}")
        find(f"pin:{p['id']}.{pid}")
    if p.get("offBoard"):
        continue
    if set(p["placement"]) != set(pin_ids):
        errors.append(f"{p['id']}: placement keys {sorted(p['placement'])} != pins {sorted(pin_ids)}")
    for pid, hole in p["placement"].items():
        if not HOLE_RE.match(hole):
            errors.append(f"{p['id']}.{pid}: part leads must go in terminal holes, got {hole}")
        occupy(hole, f"{p['id']}.{pid}")
        union(f"pin:{p['id']}.{pid}", node_of(hole))

# DIP-14 geometry: pins 1-7 in row f, consecutive descending columns; 8-14 in row e, ascending
for p in data["parts"]:
    if p["kind"] != "dip14":
        continue
    pl = p["placement"]
    c1 = int(pl["1"][1:])
    for n in range(1, 15):
        exp = f"f{c1 - (n - 1)}" if n <= 7 else f"e{c1 - 6 + (n - 8)}"
        if pl[str(n)] != exp:
            errors.append(f"{p['id']} pin {n} at {pl[str(n)]}, DIP geometry says {exp}")

for w in data["wires"]:
    for end in (w["from"], w["to"]):
        if HOLE_RE.match(end) or RAIL_RE.match(end):
            occupy(end, w["id"])
    union(node_of(w["from"]), node_of(w["to"]))

# ---- compare with reference netlist -----------------------------------------
derived: dict[str, set[str]] = {}
for pin in all_pins:
    derived.setdefault(find(f"pin:{pin}"), set()).add(pin)
derived_sets = {frozenset(s) for s in derived.values()}

ref_sets = {frozenset(n["nodes"]) for n in data["nets"]}
nc = set(data["noConnect"])
listed = set().union(*ref_sets) | nc
if listed != all_pins:
    errors.append(f"pins missing from netlist: {sorted(all_pins - listed)}; unknown: {sorted(listed - all_pins)}")
expected = ref_sets | {frozenset([p]) for p in nc}
for s in derived_sets - expected:
    errors.append(f"built circuit has net not in reference: {sorted(s)}")
for s in expected - derived_sets:
    errors.append(f"reference net not built: {sorted(s)}")

# a no-connect pin must sit on a strip with nothing else in it (no stray wire)
strip_users: dict[str, list[str]] = {}
for spot, who in occupied.items():
    if HOLE_RE.match(spot):
        strip_users.setdefault(node_of(spot), []).append(who)
for p in nc:
    pid, pin = p.split(".")
    users = strip_users.get(node_of(parts[pid]["placement"][pin]), [])
    if users != [p]:
        errors.append(f"no-connect pin {p} shares its strip with {users}")

# ---- steps ------------------------------------------------------------------
wires = {w["id"]: w for w in data["wires"]}
seen: list[str] = []
for s in data["steps"]:
    if s["kind"] not in ("part", "wire"):
        continue
    t = s["target"]
    seen.append(t)
    if t not in (parts if s["kind"] == "part" else wires):
        errors.append(f"step {s['id']} targets unknown {s['kind']} {t}")
        continue
    text = s["instruction"]
    if s["kind"] == "part" and parts[t]["kind"] == "dip14":
        pl = parts[t]["placement"]  # chips are described by their row ranges
        holes = [pl["1"], pl["7"], pl["8"], pl["14"]]
    elif s["kind"] == "part":
        holes = parts[t]["placement"].values()
    else:
        holes = [wires[t]["from"], wires[t]["to"]]
    for h in holes:
        m = RAIL_RE.match(h)
        if m:
            needle = f"{m.group(1)} rail at column {m.group(2)}"
        elif HOLE_RE.match(h):
            needle = h
        else:
            continue  # off-board pin
        if not re.search(rf"(?<![A-Za-z0-9]){re.escape(needle)}(?![0-9])", text):
            errors.append(f"step {s['id']} ({t}) text does not name {needle!r}")
for item in list(parts) + list(wires):
    if seen.count(item) != 1:
        if not (item in parts and parts[item].get("offBoard")):
            errors.append(f"{item} appears {seen.count(item)} times in steps")
if seen[-2:] != ["W26", "W25"]:
    errors.append("supply leads must be the last two installs, ground (W26) first")

# ---- numbers ----------------------------------------------------------------
VCC = 5.0
R2 = 10e3
VIL, VIH = 1.5, 3.5  # 74HC at 5 V (interpolated from the 4.5 V / 6 V datasheet limits)
r_on = R2 * (VCC / VIL - 1)    # LDR above this -> input surely LOW -> LED on
r_off = R2 * (VCC / VIH - 1)   # LDR below this -> input surely HIGH -> LED off
led = [(voh - vf) / 220 * 1e3 for voh in (4.3, 4.8) for vf in (2.2, 1.8)]

print(f"parts {len(parts)}, wires {len(wires)}, steps {len(data['steps'])}, nets {len(ref_sets)}, no-connect {len(nc)}")
print(f"LDR > {r_on/1e3:.1f} kOhm -> LED surely ON; LDR < {r_off/1e3:.2f} kOhm -> LED surely OFF; in between: undefined zone")
print(f"LED current {min(led):.1f}-{max(led):.1f} mA (74HC output abs max 25 mA)")
if errors:
    print(f"\nFAIL: {len(errors)} problem(s)")
    for e in errors:
        print("  -", e)
    sys.exit(1)
print("OK: built circuit matches the Tinkercad netlist exactly.")
