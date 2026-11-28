# Hardware organizer labels

Printable labels for a metric hardware organizer (M2.5–M10), plus solid icons
for embossing, extruding or colouring them on 3D-printed label plates.

Everything is generated from one data file, [`hardware.json`](./hardware.json).
**Edit the JSON, then regenerate. Never hand-edit the generated SVGs.**

## Contents

| Path | What it is | Edit it? |
|---|---|---|
| [`hardware.json`](./hardware.json) | Master matrix: hardware types, sizes, lengths and icon paths | **Yes:** this is the source of truth |
| [`generate.mjs`](./generate.mjs) | Checks the JSON, holds the icon drawings, and writes the sheets and raw icons | Only to add or change drawings or layout |
| [`catalog.mjs`](./catalog.mjs) | Validation for `hardware.json` and the allowed `category`, `head` and `drive` values, shared by `generate.mjs` and the MCP server | Only to change the rules or vocabularies |
| [`flatten_icons.py`](./flatten_icons.py) | Turns `icons/*.svg` into single solid shapes sized in mm | Rarely |
| `hardware-labels-m*.svg` | Generated paper label sheets, one per thread size | No (generated) |
| `icons/*.svg` | Generated solid icons, one per hardware type | No (generated) |
| `.venv/` | Local Python environment for the flatten step (git-ignored) | No |
| [`mcp-impl/`](./mcp-impl/README.md) | Read-only MCP server that lets AI agents search for and fetch the icons | See its README |

## Regenerating

Run this from this directory:

```sh
node generate.mjs && .venv/bin/python flatten_icons.py
```

Always run both, in that order. `generate.mjs` rewrites `icons/*.svg` with
white layered shapes, and `flatten_icons.py` turns them back into solid shapes.

### First-time setup (or after deleting `.venv`)

You need Node 18+ and Python 3:

```sh
python3 -m venv .venv
.venv/bin/pip install picosvg skia-pathops
```

## The data file: `hardware.json`

```json
{
  "units": "mm",
  "hardware": [
    {
      "id": "socket_head_cap_screw",
      "name": "Socket-head cap screw",
      "note": "Hex socket; length below head",
      "category": "screw",
      "head": "socket",
      "drive": "hex_socket",
      "aliases": ["SHCS", "Allen screw"],
      "icon": "icons/socket_head_cap_screw.svg",
      "glyphs": ["socket", "hexDrive"],
      "sizing": "thread-length",
      "sizes": { "M3": [4, 5, 6, 8], "M4": [6, 8, 10] }
    }
  ]
}
```

| Field | Meaning |
|---|---|
| `id` | snake_case, unique. Also the icon filename. |
| `name` | Row name printed beside the labels on the sheet (not on the label itself). Must be unique. |
| `note` | Short description under the row name. |
| `category` | `screw`, `bolt`, `insert`, `nut` or `washer`. Nuts and washers must use `thread` sizing; screws and bolts can't; inserts must use `thread-length` (inner machine thread x overall length). |
| `head` | Screws, bolts and inserts only, and required for them: `socket`, `button`, `low_profile`, `countersunk`, `pan`, `hex`, `round` or `flanged`. |
| `drive` | Screws, bolts and inserts only, and required for them: `hex_socket`, `phillips`, `pozidriv`, `external_hex` or `none`. |
| `aliases` | Optional. Other names people search for, such as `"Allen screw"` or `"coach bolt"`. Not empty, and unique ignoring case. |
| `icon` | Must be exactly `icons/<id>.svg`. |
| `glyphs` | Names of drawings in the `icons` object in `generate.mjs`. Two for screws, bolts and inserts (`[profile, head/drive or end view]`), one for nuts and washers. |
| `sizing` | How sizes are written; see below. |
| `sizes` | Shape depends on `sizing`. |

`category`, `head`, `drive` and `aliases` are only used for searching, by
the [MCP server](./mcp-impl/README.md). They don't appear on the sheets. To
allow a new head or drive value, add it to `HEADS` or `DRIVES` in
[`catalog.mjs`](./catalog.mjs).

### Sizing kinds

| `sizing` | Used for | `sizes` shape | Label text |
|---|---|---|---|
| `thread-length` | Machine screws, bolts and threaded inserts | `{ "M3": [lengths…], … }` | `M3 x 10` |
| `diameter-length` | Wood screws | `{ "4": [lengths…], … }` (diameter, no `M`) | `4 x 30` |
| `thread` | Nuts and washers | `["M3", "M4", …]` | `M3` |

Lengths are in mm, in strictly ascending order, with no duplicates.

### How sheets are built from it

- There is one sheet per thread size that appears in any `thread` or
  `thread-length` entry. For example, `M7` gives `hardware-labels-m7.svg`.
- A hardware type appears on a sheet only if it has that size. Wood diameter
  `"4"` goes on the `M4` sheet, so every wood diameter needs a matching
  M-size sheet; the generator checks this.
- Rows follow the order of entries in the JSON. Columns follow the lengths.

### What the validation checks

Every run checks the JSON first, using [`catalog.mjs`](./catalog.mjs). If anything is wrong, it lists every problem
and stops without writing any files. It catches:

- JSON syntax errors, a wrong root shape, or `units` that isn't `"mm"`
- missing or unknown fields (for example the typo `sizez`), and entries that
  aren't objects
- duplicate or non-snake_case `id`, duplicate `name`, empty `name` or `note`
- an `icon` path that isn't `icons/<id>.svg`
- unknown glyph names, or the wrong number of glyphs for the sizing kind
- badly formed sizes (`M3` for machine sizes, `3` for wood sizes, and no
  numbers or `null` in thread lists), duplicate or unordered sizes
- lengths that aren't positive numbers in strictly ascending order
- a wood diameter with no matching M sheet
- a missing or unknown `category`; `head` or `drive` missing or unknown on a
  screw, bolt or insert, or present on a nut or washer; sizing that doesn't suit the
  category; empty or duplicate `aliases`

## Common tasks

### Add or remove a size or length

Edit the `sizes` of the relevant entry in `hardware.json`, then regenerate.
Adding a new thread size, for example `"M12"`, to any entry creates a new
`hardware-labels-m12.svg`.

### Add a hardware type that can reuse existing drawings

Add an entry to `hardware.json` that uses existing `glyphs`, with its
`category` (and `head` and `drive` for screws, bolts and inserts), then regenerate.
The icon file is created automatically. Rebuild the MCP server's Docker image
so agents see the new type.

### Add a hardware type that needs a new drawing

1. Add a drawing to the `icons` object in `generate.mjs` (see the drawing rules
   below).
2. Reference it in the new entry's `glyphs` in `hardware.json`.
3. Regenerate, then check the result visually and for printability (see below).

### Remove a hardware type

Delete its entry from `hardware.json`, regenerate, and delete its old file in
`icons/`. The generator doesn't remove stale icon files. If no other entry
uses its drawing, you can also delete the drawing from `generate.mjs`.

## Drawing rules (the `icons` object in `generate.mjs`)

- Each drawing is SVG markup on a **28 × 28 unit grid** (`viewBox 0 0 28 28`).
- Draw solid parts in black (the default fill). Draw cut-outs, such as
  threads, drive recesses and nut holes, with `fill="white"` or a white
  `stroke`. The flatten step subtracts every white shape from the black ones,
  turning them into real holes.
- Shared parts are defined as constants: `shank` (threaded shaft),
  `hexagon`, `hole` and `countersunkHead`.
- **Minimum feature size: at least about 1.6 units** for any cut-out line and
  for any black material left between cut-outs or near an edge. The exported
  icon is 10 mm tall, so 1 unit ≈ 0.357 mm, and 1.6 units ≈ 0.57 mm, which
  prints with a 0.4 mm nozzle. Head/drive drawings are scaled to 24/28 inside
  a pair, so use about 1.8 units for their fine details.
- Avoid lines that run into tips or edges and leave slivers. For example,
  thread lines stop above the screw's tip.
- Head/drive drawings are named after the drive (`hexDrive`, `phDrive`,
  `pzDrive`, `externalHex`, `carriageHead`). Profiles are named after the head
  (`socket`, `button`, `wideHead`, `countersunk`, `woodCountersunk`, `bolt`,
  `pan`, `carriage`, `insert`).

## Output details

### Paper label sheets (`hardware-labels-m*.svg`)

- Each label is **38 × 12 mm**, with **2 mm gaps**. Labels contain only icons
  and editable sizing text. The hardware name and note sit to the left,
  outside the labels.
- Screws and bolts show two icons (profile + head/drive). Threaded inserts
  show two views; nuts and washers show one.
- The SVG sizes are in mm. Print at 100% or actual size, not "fit to page".
- Each sheet embeds its **own copy** of all the drawings, as `<symbol>`
  elements. It doesn't link to `icons/`, so the sheets stay self-contained and
  print correctly anywhere. The drawings come from the same code as
  `icons/`, so they can't drift apart if you regenerate. The sheet copies are
  layered black and white, not flattened.
- Carriage-bolt labels use a slightly different icon layout, because the
  generator special-cases the `carriage` profile.

### Solid icons (`icons/*.svg`)

- Each file is **one black path with real holes**, using the nonzero fill
  rule. There are no white shapes, so they're ready to emboss, extrude or use
  as a colour region in CAD (SolidCraft, Fusion) or a 3MF workflow.
- All icons are **10 mm tall**, which fits a 12 mm label plate with 1 mm
  margins. Width follows the shape: single icons are about 8.6–10 mm and
  pairs about 16.9–18.3 mm. A pair leaves about 17 mm of a 38 mm plate for
  text.
- To change the physical height, edit `ICON_HEIGHT_MM` in `flatten_icons.py`.
  If you make it smaller, recheck the minimum feature size.
- Screw shanks are split into separate pieces by the thread cuts. That's fine
  for embossing or colour regions. A freestanding cut-out of the icon alone
  would fall apart.

### Checking printability

After changing drawings, render the icons at print scale and confirm that
every black area and every gap is at least 0.5 mm wide. The checks done so
far rendered each icon at 40 px/mm with `rsvg-convert`, applied a 0.5 mm disk
opening (numpy/scipy) to the black areas and to the gaps, and flagged
anything the opening removed. Sharp tips (countersunk corners, wood-screw
points, serrated teeth) are expected to flag slightly; slicers just round
them. Quick sanity checks:

```sh
for f in hardware-labels-*.svg icons/*.svg; do xmllint --noout "$f" && rsvg-convert "$f" -o /tmp/check.png || echo "BAD $f"; done
grep -L 'fill="white"' icons/*.svg | wc -l   # should equal the number of icons
```

## Decisions so far (history)

- **Scope:** M2.5–M10, including M7 and M9, which are uncommon but were added
  on request. Lengths are suggested organizer sizes, not a confirmed
  inventory.
- **Label style:** black on white, no subtitle text inside labels; icon(s) and
  size only.
- **Two icons for screws and bolts:** profile + head/drive, so that, for
  example, a metric hex-socket countersunk screw can be told apart from a
  PH or PZ wood screw.
- **Wood screws** (PH and PZ countersunk): diameters 2.5, 3, 4, 5, 6 and 8,
  written as `diameter x length` with no `M`. Length includes the head.
- **Carriage / coach bolts:** M5–M10. Length is measured below the head.
- **Low-profile wide-head screw** is kept separate from the hex-head bolt.
- **Removed types:** flange nut, grub/set screw, and thin (jam) hex nut.
  Heat-set threaded inserts have since been added back as a separate type.
- **Wood threaded insert** (screw-in, flanged, hex drive): M4–M10, written as
  `inner thread x overall length`, for example `M6 x 13`. Category `insert`,
  head `flanged`. Reuses the `hexDrive` end view; the `insert` profile shows
  the flange, external wood thread and the through bore.
- **Heat-set threaded insert** (knurled brass): M2.5–M8, written as
  `inner thread x overall length`, for example `M3 x 5`. Category `insert`;
  the icon pairs a knurled side profile with an end-on bore view. Lengths are
  suggested organizer sizes and may not match every insert manufacturer.
- **Icons:** thickened for a 10 mm print height on a 12 mm plate. The
  wide-head profile doesn't show the socket (the drive icon does), and the
  carriage profile doesn't show the head line.

## Possible next steps

- Have the sheets embed the flattened `icons/*.svg` instead of their own
  layered copies, and only the drawings each sheet uses.
- Have `generate.mjs` run the flatten step itself, so it can't be forgotten.
- Have the generator delete stale files in `icons/` when a type is removed.
- Add the 0.5 mm printability check to the repository as a script.
