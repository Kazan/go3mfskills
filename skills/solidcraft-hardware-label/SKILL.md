---
name: solidcraft-hardware-label
description: Adds a 42 x 14 x 0.92 mm organizer label for screws, bolts, threaded inserts, nuts or washers to the active SolidCraft design — hardware icon from the hardware-icons MCP server on the left, size text on the right, flush two-colour inlays, 0.4 mm edge fillets, one component per label laid out on a growing square grid. Use when asked to make, add or batch hardware labels, bin/drawer tags or fastener labels in SolidCraft, e.g. "M6 hex-head bolt 85/65" or "label for M4 nyloc nuts".
---

# SolidCraft hardware label

Needs two MCP servers: **solidcraft** and **hardware-icons**. Load their tools
with tool search first. Always work in the **active** SolidCraft design; never
start a new design or open a file unless the user says so.

## Scope and Entry Gate

Use this skill for **standalone labels only**: independent 42×14 mm components 
arranged in a grid for drawer systems, label sheets, storage racks, or organizing 
multiple labeled items in one design.

**NOT for Gridfinity bins.** If the active design contains a Gridfinity bin and you 
want the label embedded directly into the bin's surface (front wall, scoop, or ledge), 
use **solidcraft-gridfinity-bin-labels** instead.

### Entry check (Step 0)

Before starting Step 1 (Parse), always:

1. Run `component.list` and check for any component with name matching `GF Bin*` 
   OR inspect features for `GF Envelope`, `GF Cavity`, `GF Feet`
2. If a Gridfinity bin is detected:
   - Ask user: "This design contains a Gridfinity bin. Would you like to:"
   - Offer two options:
     - **"Add a standalone label component to this design"** (use this skill)
     - **"Embed a label directly in the bin's surface"** (use solidcraft-gridfinity-bin-labels skill)
3. If user picks embedded, stop and load/invoke **solidcraft-gridfinity-bin-labels**
4. If user picks standalone, proceed normally to Step 1

## Label spec (fixed unless the user overrides it)

| Item | Value |
|---|---|
| Blank | 42 x 14 x 0.92 mm, centred on the component origin, Z 0..0.92 |
| Edges | all 12 outer edges filleted 0.4 mm |
| Icon + text | flush inlays: 0.6 mm pockets (5 layers at 0.12 mm), filled by separate bodies, Z 0.32..0.92 |
| Colours | base body `#f3f0e7`, component (so every inlay) `#202020` |
| Icon zone | X -18 .. -5.5 (3 mm from the left edge), fit inside 12.5 x 8 mm, centred at (-11.75, 0) |
| Text zone | anchored at (-4.5, 0), left / middle, ends by X 19; Arial bold, cap height 3.5 mm (down to 2.5 to fit) |
| Text | `<thread> <lengths joined by />`, e.g. `M6 85/65`; nuts/washers: `M6` |
| Grid pitch | 46 mm in X, 18 mm in Y (4 mm gaps) |

Document parameters `LabelWidth`, `LabelHeight`, `LabelThickness`,
`BorderFillet`, `InlayDepth` drive these; add any that are missing.

## Print profile

Default: Bambu Studio, first layer **0.20 mm**, subsequent layers **0.12 mm**,
flat on Z 0, no raft or variable layer heights. Seven layers total:
`0.20 + 6 * 0.12 = 0.92 mm`; two base layers, then five inlay layers.
For another profile, confirm both heights and choose `first + n * layer`
near 0.9 mm but strictly below 1 mm (prefer the lower value on a tie).
Verify the final layer Z in the slicer preview; CAD checks alone do not
verify the sliced height or guarantee physical printing tolerances.

## Workflow

Copy this checklist and tick it off:

```
- [ ] 0. Entry gate: check for Gridfinity bin and clarify route
- [ ] 1. Parse the request; ask if anything below is unclear
- [ ] 2. Resolve icon(s) with hardware-icons
- [ ] 3. Read the active design: parameters, existing labels, next number and slot
- [ ] 4. Build the label in a new component (REFERENCE.md recipe)
- [ ] 5. Move the occurrence to its grid slot, ground it
- [ ] 6. Verify, screenshot, save
```

0. **Entry gate.** Run `component.list` and check for Gridfinity bin (see [Scope](#scope-and-entry-gate)).
   If bin detected, ask user to clarify standalone vs embedded route. Stop if embedded.
1. **Parse.** Extract hardware type, thread (`M6`) or wood-screw diameter, and
   lengths. Several labels in one request: build them one at a time, in order.
2. **Icons.** `search_icons` with `category`, `head`, `drive`, `thread`/`diameter_mm`;
   then `get_icon` for the SVG. One icon id per hardware type; an SVG may hold
   several views (the hex bolt has side view + hex) — insert it whole.
3. **Design state.** `document.list` (act on `active_document_id`),
   `inspect_design {timeline: "summary", sketches: false, bodies: "names"}`,
   `component.list`. Labels are components named `Label NN - ...`. Next `NN` is
   the highest existing number + 1 (zero-padded to 2). Slot: see [Grid](#grid).
4. **Build** with one `batch` per stage, exactly as in
   [REFERENCE.md](REFERENCE.md). Build at the origin first, move last.
5. **Place** with `occurrence.move` `to_matrix`, then `occurrence.ground`.
6. **Verify** (REFERENCE.md checks), take a `top` screenshot of the new label
   and show it, then `save` with no path when the design has a file. Report the
   label text, icon id, component name and slot.

## Ask for clarification (ask_user) when

- no SolidCraft design is open;
- the active design is a **Gridfinity bin** (use entry gate above; offer choice of route);
- the hardware type is ambiguous (e.g. "M5 screw": socket, button, countersunk,
  pan?) or `search_icons` returns several or no matches;
- the thread/diameter is not in the icon's `sizes` (lengths not listed by
  `list_combinations` are fine: they are suggestions, not inventory);
- the text will not fit the text zone even at 2.5 mm cap height;
- the active design has bodies outside `Label NN` components, or labels built
  to a different spec: confirm before mixing;

Do not ask about anything the spec table already answers.

## Grid

Slots fill a growing square so existing labels never move. For slot index
`n` (0-based): `k = floor(sqrt(n))`, `r = n - k*k`;
if `r <= k` then `(col, row) = (k, r)` else `(col, row) = (r - k - 1, k)`.
Position: `x = col * 46`, `y = -row * 18`, `z = 0`.
Use the lowest `n` whose position no existing label occurrence occupies
(compare occurrence transforms from `component.list`).

Order: (0,0) (1,0) (1,1) (0,1) (2,0) (2,1) (2,2) (0,2) (1,2) (3,0) ...
