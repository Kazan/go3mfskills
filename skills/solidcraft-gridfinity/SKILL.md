---
name: solidcraft-gridfinity
description: Models standard 42 mm Gridfinity baseplates, open and divided bins with optional finger scoops and label tabs, object-shaped inserts, and drawer-fitting layouts in SolidCraft using parametric sketches, per-cell mating feet and measured geometry checks. Asks the user which bin options to include before modeling. Use when asked to create, resize or arrange Gridfinity grids, baseplates, bins, scoops, label tabs, compartment organizers, tool inserts or drawer layouts in SolidCraft.
---

# SolidCraft Gridfinity

Needs the **solidcraft** MCP server. Discover its tools with tool search first.
This skill covers the shared interface and routes to task-specific recipes;
no OpenSCAD installation, external generator or other installed skill is needed.

## Quick start

- "Make a 3 x 2 Gridfinity bin, 5 units tall in SolidCraft."
- "Divide a 2 x 2, 3-unit bin into two equal compartments."
- "Fit Gridfinity baseplates in a 310 x 450 mm drawer with 1 mm edge gaps."
- "Make a Gridfinity insert for this caliper using its measured envelope."

Read [geometry.md](references/geometry.md) before modeling, then [recipes.md](references/recipes.md).
For drawer sizing or multiple placed parts, also read [layouts.md](references/layouts.md).

## Defaults and boundaries

| Item | Default |
|---|---|
| Grid / height pitch | 42 mm / 7 mm |
| Bin footprint | `42 * NX - 0.5` by `42 * NY - 0.5` mm |
| Bin height | `7 * HU` mm from foot bottom to open wall top |
| Bin base | 4.75 mm mating foot + 2.25 mm bridge/floor; cavity starts at Z 7 |
| Wall / divider | 1.2 mm / 1.2 mm |
| Baseplate | Standard socket above a 1 mm solid backing; total 6 mm |
| Finger scoop, label tab | Asked every time (see [Bin options](#bin-options)); recipe stage 2b |
| Stacking lip, magnets, screws | Off; not part of these recipes |

This is a **non-stacking** bin by default, not a claim of compatibility with
every Gridfinity variant. Never add or omit a scoop, label tab, lip or hardware
holes silently. For a lip or holes, agree on a reference/profile and validate
a separate recipe. Do not change the 42 mm pitch to fill leftover drawer space.

## Bin options

Before modeling a bin, ask with `ask_user` in **one** form, after
pre-filling anything the request already states. Skip only the fields the user
answered explicitly; a request that says nothing about a feature has not
declined it. For baseplates ask only for NX, NY, backing thickness (default 1 mm)
and the two Output fields.

| Field | Choices | Default | Notes |
|---|---|---|---|
| Footprint | NX, NY positive integers | none, must be given | Grid cells, not mm |
| Height | HU integer >= 2 | none, must be given | Height is `7 * HU` mm. For a target in mm, offer the HU below and above it (60 mm: HU 8 = 56 mm or HU 9 = 63 mm); never round silently |
| Finger scoop | yes / no; weight 0 < s <= 1 | yes, s = 1 | Curved ramp on the front (-Y) wall, radius `s * (H - 7) / 2` |
| Label tab | none / full width | full width | 36° ledge flush with the back (+Y) rim, 15.85 mm deep; needs HU >= 3 |
| Compartments | count along X and Y | 1 x 1 | Equal unless the user gives sizes (recipe stage 4) |
| Wall thickness | mm | 1.2 | Keep `3.75 - wall > 0` for the inner corner radius |
| Output | save and/or 3MF export | save + 3MF | Files go in the current project; see [Output location](#output-location) |
| Output folder | proposed folder / another path | proposed folder | Show the full path you will use |

If the user asks for a lip, magnets, screws, or a 42 mm tab placed at the left,
centre or right, say that these recipes do not cover it. Offer to build the
bin without it, or to develop and measure a separate recipe.
Record the answers in the final report.

## Workflow

```
- [ ] 1. Establish the part type, then ask for the bin options in one form
- [ ] 2. Inspect the active document and plan names, placement and parameters
- [ ] 3. Calculate geometry, expected volumes and bounding boxes
- [ ] 4. Build the envelope, then the per-cell foot/socket interface
- [ ] 5. Add the chosen scoop/tab, then compartments or object pockets
- [ ] 6. Check measurements, rebuilds, placement and visual appearance
- [ ] 7. Save CAD; export only requested printable bodies; report verification
```

1. **Scope.** For a bin, ask the [Bin options](#bin-options) form. Also ask for
   unequal compartment dimensions, drawer measurements, or object dimensions
   and desired clearance. NX/NY must be positive integers. These open-bin
   recipes require HU >= 2, and HU >= 3 with a label tab.
   Distinguish grid units from mm; do not interpret "35 mm usable depth" as HU 5.
2. **State.** Read `document.list` and
   `inspect_design {measure:false, sketches:false}`. Act on the active document.
   Never replace it with `new_design`/`open` without permission. For tests, ask
   to use a separate `new_design {new_tab:true}` or a headless CLI process.
3. **Ownership.** Create one root-level component per printable part using
   `component.create {parent:0, activate:true}`. Give each part unique feature,
   body and parameter names. The reference recipes use GF_/BP_ for one part;
   namespace them for additional parts. Do not repurpose unrelated parameters.
4. **Build.** Use expression-driven rounded sketches and targeted booleans.
   Run one `batch {verbose:false}` per stage, keeping risky booleans separate.
   On failure, read `failed.index`, `failed.error` and `rolled_back`; fix the
   failing step, not the interface dimensions or tolerances to hide the error.
5. **Check.** Follow the acceptance checks in [recipes.md](references/recipes.md).
   A successful command or screenshot alone does not verify mating geometry.
6. **Finish.** Save to the design's existing file, or to the agreed
   [Output location](#output-location) for a new design. Export with an
   explicit body list to the same folder.
   Report component/body names, cell counts, actual dimensions, optional features,
   saved/exported paths and which CAD/slicer/physical checks were performed.

## Output location

Save the design and its exports inside the **current project**: the
workspace or working directory the user made the request from. Never leave
them only in SolidCraft's temporary or recovery folder, and never write them
in a skill or plugin folder unless asked.

Put each part in a folder named for what it is for, under a `gridfinity/`
folder at the project root, and use the same name for its files:

```
<project>/gridfinity/bin-2x3x8-scoop-tab/bin-2x3x8-scoop-tab.sc
<project>/gridfinity/bin-2x3x8-scoop-tab/bin-2x3x8-scoop-tab.3mf
<project>/gridfinity/baseplate-4x5/baseplate-4x5.sc
<project>/gridfinity/drawer-kitchen-left/   (a layout and its parts)
```

Name the folder after the purpose the user gave (`screwdriver-insert`,
`drawer-kitchen-left`). If none was given, use the part type and size plus the
options chosen. Reuse an existing Gridfinity folder in the project if it
follows another convention. Before writing, check that the target files do
not already exist. If they do, ask whether to overwrite them or use a new name.

Propose the full folder in the Bin options form, and offer these choices:
the proposed folder, another folder in the project, or another path. Ask in
the form when the project root is unclear, for example several workspace
roots, or none.

The SolidCraft server may only write to its own folders. If it refuses the
project path, offer the user two options:
- add `--allow-path <project>` to the server's arguments; or
- save and export to the server's allowed folder, then copy into the agreed
  folder and confirm the copies match (for example with `cmp`).

Report a file as saved only once it exists at the agreed path. If you copied
it there, say that SolidCraft's open design still points at the temporary file.

## Ask before proceeding when

- "Grid", "height", units, compartment arrangement or the target variant is unclear.
- Any [Bin options](#bin-options) field is unanswered, including scoop and label tab.
- A custom insert lacks a measured object envelope, orientation, clearance, or
  a choice between an integral pocket and a removable insert.
- Drawer dimensions do not accommodate a whole cell, or a bin exceeds the
  available height/print bed; present whole-cell alternatives instead of scaling.
- The output folder is ambiguous, outside the current project, or already
  holds files with the same names.
- Existing Gridfinity parts use different floor, lip, clearance or height
  conventions, or an edit would alter shared parameters/components.
- The requested wall leaves no valid inner corner radius or object clearance
  consumes the floor/walls; explain the geometric conflict.
