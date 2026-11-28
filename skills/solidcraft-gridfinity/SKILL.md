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

Before modeling, inspect the open designs (Workflow step 2, read-only), then
ask with `ask_user` in **one** form, after pre-filling anything the request
already states. Skip only the fields the user answered explicitly; a request
that says nothing about a feature has not declined it. For baseplates ask only
for Target design, NX, NY, backing thickness (default 1 mm) and the two Output
fields.

| Field | Choices | Default | Notes |
|---|---|---|---|
| Target design | new design in a new tab / add to the active design / modify a part in the active design | new tab, or the active design when it is empty and unsaved | Name the active design, its file and its Gridfinity parts in the field description; see [Target design](#target-design) |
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

## Target design

- **New design (new tab).** `new_design {name, new_tab:true}` and build
  there. The design that was open stays open and unchanged. Name the new design
  after the output folder. Over a design with content, never run `open`, or
  `new_design` without `new_tab`: either one replaces the design.
- **Add to the active design.** Build in a new root component next to what is
  already there. Check that GF_/BP_ names are free and namespace them if not
  (for example GF2_). Place the part where it does not overlap existing bodies,
  unless the user asked for a mating check.
- **Modify a part in the active design.** List its Gridfinity components in
  the form and let the user pick one. Change only that component's parameters
  and features. Before changing a parameter that other parts use, list those
  parts and ask. Run `check_parameters` with the new values before you set them.

If several designs are open, the form names the active one. To work in
another, switch with `documents {action:"switch"}` only after the user picks
it. When you add to or modify an existing design, save to its existing file,
or ask before saving it under another name. Exports still go to the
[Output location](#output-location).

## Workflow — Sequential Execution Required

⚠️ **CRITICAL: Steps 1–7 must execute in strict order. Each step has entry conditions, mandatory actions, and exit validation. Do not skip, combine, or abbreviate steps. Do not proceed to the next step until all exit criteria pass.**

Deviations that cause skill failures include:
- Skipping any step or its parts
- Inferring geometry without calculating it first
- Constructing commands manually instead of using provided recipes
- Abandoning a step when it encounters complexity
- Omitting validation checks after each major operation

### Step 1: Inspect Current State
**Entry condition:** `solidcraft-documents` and `solidcraft-inspect_design` are available

**Actions:**
1. Run `solidcraft-documents {}` to list open designs
2. For the active design, run `solidcraft-inspect_design {bodies:"names", sketches:false, timeline:"summary"}`
3. Report: design name, file path (if saved), existing components, parameters

**Exit validation:**
- Design state is known and reported to user
- If Gridfinity parts exist, list them by component name and GF_*/BP_ prefixes
- **Cannot proceed until this information is confirmed**

### Step 2: Confirm Bin Options via Form
**Entry condition:** Step 1 complete

**Actions:**
1. Display the [Bin options](#bin-options) form with all required fields
2. Validate form responses:
   - **NX, NY:** positive integers >= 1
   - **HU:** positive integer >= 2; **if label tab selected, HU must be >= 3**
   - **Wall thickness:** 0 < wall < 3.75 mm
   - **Target design:** new tab / add to active / modify existing
   - **Output folder:** path confirmed as writable
3. Reject invalid combinations (e.g., HU 2 with label tab → ask again)

**Exit validation:**
- All fields valid and consistent with Gridfinity constraints
- Contradictions flagged and corrected; user confirms
- Output folder path confirmed and writable
- **Cannot proceed until all validations pass**

### Step 3: Calculate Geometry and Expected Values
**Entry condition:** Step 2 form accepted

**Actions:**
1. Compute all parametric dimensions from geometry.md contract:
   ```
   GF_Pitch = 42
   GF_NX = <form value>
   GF_NY = <form value>
   GF_HU = <form value>
   GF_Wall = <form value or 1.2>
   GF_L = GF_NX * 42 - 0.5
   GF_W = GF_NY * 42 - 0.5
   GF_H = GF_HU * 7
   GF_X0 = -42 * (GF_NX - 1) / 2
   GF_Y0 = -42 * (GF_NY - 1) / 2
   GF_Depth = GF_H - 7
   GF_XI = GF_L / 2 - GF_Wall
   GF_YI = GF_W / 2 - GF_Wall
   ```

2. Calculate expected **open bin volume** using geometry.md formula:
   ```
   A(w,d,r) = w*d - (4-pi)*r²
   Vfoot = 6864.573602 mm³ (per geometry.md)
   Li = GF_L - 2*GF_Wall
   Wi = GF_W - 2*GF_Wall
   Ri = 3.75 - GF_Wall
   
   Vexpected = A(GF_L, GF_W, 3.75) * (GF_H - 4.75)
             - A(Li, Wi, Ri) * (GF_H - 7)
             + GF_NX * GF_NY * Vfoot
   ```

3. Calculate expected **bounding box** (centered at origin, Z from 0):
   ```
   bbox_min = [-GF_L/2, -GF_W/2, 0]
   bbox_max = [+GF_L/2, +GF_W/2, GF_H]
   ```

4. If scoop selected: note expected scoop volume contribution (~0.5% of main volume)
5. If tab selected: note expected tab volume contribution (~2–3% of main volume)

**Exit validation:**
- All parameters computed without error
- Expected volume and bbox calculated and stored
- **Report to user: "Expected volume <X> mm³, bbox <min> to <max> mm"**
- **Cannot proceed until calculations confirmed**

### Step 4: Build Envelope and Mating Feet (Recipes Stage 1 + 2)
**Entry condition:** Step 3 complete with validated geometry

**Actions:**
1. If target is "new tab": run `solidcraft-new_design {name: <part_name>, new_tab: true}`
2. If target is "add to active": proceed with active design
3. Create component: `solidcraft-execute {command: "component.create", params: {name: "GF Bin 01", parent: 0, activate: true}}`

4. Execute **Stage 1** (Envelope) using **exactly** the JSON recipe from recipes.md stage 1:
   - Substitute GF_NX, GF_NY, GF_HU with computed values
   - Run `solidcraft-execute {command: "batch", params: {commands: [<stage1_json>], verbose: false}}`
   - Verify one body named "GF Bin" created

5. Execute **Stage 2** (Feet) using **exactly** the JSON recipe from recipes.md stage 2:
   - Run `solidcraft-execute {command: "batch", params: {commands: [<stage2_json>], verbose: false}}`
   - Verify "GF Feet" pattern completed with no errors

6. **Measure and validate:**
   - Run `solidcraft-inspect_design {bodies: ["names"]}`
   - Extract volume of "GF Bin"
   - **Compare: |measured - Vexpected| / Vexpected <= 0.002 (tolerance ±0.2%)**
   - Extract bbox min/max
   - **Compare each coordinate: |measured - expected| <= 0.05 mm**
   - Report to user: "Volume <measured> mm³ (expected <expected> mm³, <delta>%); Bbox within tolerance"

**Exit validation:**
- Exactly one body present named "GF Bin"
- Volume within ±0.2% of calculated expected
- Bbox within ±0.05 mm per coordinate of calculated expected
- Timeline shows no errors or warnings in features
- **Cannot proceed until all validations pass**

**If validation fails:**
- Report the exact mismatch (e.g., "Volume measured 50000 mm³, expected 48558 mm³, +2.97%")
- Do NOT attempt to fix or simplify geometry
- Do NOT ignore the mismatch and proceed
- Stop and ask user: retry or abandon?
- **Cannot proceed to step 5**

### Step 5: Add Optional Features (Scoop and/or Label Tab)
**Entry condition:** Step 4 passed all validations

**Actions:**

**If user selected "finger scoop: yes":**
1. Add parameters (from recipe 2b.scoop):
   - `GF_Scoop = 1`
   - `GF_Scoop_R = GF_Scoop * GF_Depth / 2`
2. Execute Stage 2b Scoop using **exactly** the JSON recipe from recipes.md section "Scoop":
   - Run `solidcraft-execute {command: "batch", params: {commands: [<scoop_json>], verbose: false}}`
3. Measure volume change:
   - Run `solidcraft-inspect_design {bodies: ["GF Bin"]}`
   - Calculate delta = measured_volume - previous_volume
   - Expected scoop adds ≈ GF_Scoop_R² * (1 - π/4) * 2 * GF_XI
   - **Compare: |delta - expected_scoop_vol| / expected_scoop_vol <= 0.005 (±0.5%)**

**If user selected "label tab: full width":**
1. Add parameters (from recipe 2b.tab):
   - `GF_Tab_D = 15.85`
   - `GF_Tab_H = tan(36°) * GF_Tab_D + 1.2`
2. Execute Stage 2b Tab using **exactly** the JSON recipe from recipes.md section "Label tab":
   - Run `solidcraft-execute {command: "batch", params: {commands: [<tab_json>], verbose: false}}`
3. Measure volume change (same approach as scoop)

**Exit validation:**
- Each selected feature added without errors
- Volume changes match expected within ±0.5% (scoop) or ±1.0% (tab)
- Final bbox updated but still consistent
- Timeline shows no errors or warnings
- **Cannot proceed until all selected features validated**

**If validation fails:**
- Report which feature failed and volume mismatch
- Do NOT proceed with partial features
- Stop and ask user: retry or abandon?
- **Cannot proceed to step 6**

### Step 6: Final Measurements and Visual Verification
**Entry condition:** All geometry complete (steps 1–5 passed)

**Actions:**
1. Final inspection:
   - Run `solidcraft-inspect_design {bodies: true, timeline: "summary"}`
   - Verify no "error" or "warning" in timeline
   - Confirm all expected features present and unsuppressed

2. Report final measurements:
   - Volume (measured vs. expected)
   - Bbox (measured vs. calculated)
   - Feature count and names
   - **Print final verification table to user**

3. Take a screenshot of final model (optional but recommended):
   - Verify visual proportions match (tall for HU 8, scoop visible, tab visible)

**Exit validation:**
- No timeline errors or warnings
- All measurements finalized and confirmed
- Visual appearance matches expectations
- **Cannot proceed until confirmed**

### Step 7: Save CAD and Export 3MF
**Entry condition:** Step 6 complete with all validations passed

**Actions:**
1. **Save CAD file:**
   - Determine path: `<output_folder>/<part_name>/<part_name>.sc`
   - Create folder if needed
   - If file exists, ask user: overwrite or new name?
   - Run `solidcraft-save {path: "<full_path>", overwrite: <bool>}`
   - Verify file exists and has non-zero size

2. **Export 3MF:**
   - Determine path: `<output_folder>/<part_name>/<part_name>.3mf`
   - Run `solidcraft-execute {command: "file.export", params: {format: "3mf", path: "<full_path>", bodies: ["GF Bin"]}}`
   - Verify file exists and has non-zero size

**Exit validation:**
- CAD file saved and readable at reported path
- 3MF file exported with correct body names
- Both files verified to exist
- **Cannot proceed (workflow complete)**

### Completion and Final Report

Upon passing all 7 steps, provide structured summary:

```
✓ Gridfinity Bin Created Successfully

Specifications:
  - Footprint: NX × NY = <NX> × <NY> cells (<L> × <W> mm)
  - Height: HU <HU> = <H> mm (usable depth <H-7> mm)
  - Wall thickness: <wall> mm
  - Features: Finger scoop <yes/no>, Label tab <yes/no>

Measurements Verified:
  - Volume: <measured> mm³ (expected <expected> mm³, <delta>%)  ✓
  - Bbox: [<min>] to [<max>] mm  ✓
  - Bodies: 1 (GF Bin)  ✓
  - Timeline: no errors or warnings  ✓

Files Saved:
  - CAD: <project>/gridfinity/<part>//<part>.sc
  - 3MF: <project>/gridfinity/<part>/<part>.3mf

Ready for printing. Verify slicer shows all features and correct dimensions.
```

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

- **Any step validation fails or is incomplete.** Do not abbreviate, skip, or guess recovery. Stop and report the exact mismatch (volume %, bbox delta, feature error) and ask user: retry or abandon? Never proceed with partial results or unvalidated geometry.
- **A calculated constraint conflicts with form input.** For example, label tab selected but HU < 3, or wall thickness leaves no valid inner radius. Reject and re-ask with explanation.
- **Recipe JSON execution returns an error.** Do not attempt to fix parameters or simplify geometry. Report the error and feature details. Ask user: proceed with retry or stop?
- **Recipe recipe produces unexpected timeline state** (error, warning, unsuppressed feature, missing body). Do not suppress errors or proceed with anomalies. Report and ask: retry or stop?
- **Output folder does not exist or is not writable.** Confirm path with user; create folder if permission allows; ask `--allow-path` if needed.
- "Grid", "height", units, compartment arrangement or the target variant is unclear.
- Any [Bin options](#bin-options) field is unanswered, including scoop and label tab.
- It is unclear whether to build in a new design, add to the active one, or modify one of its parts, or several designs are open.
- A custom insert lacks a measured object envelope, orientation, clearance, or a choice between an integral pocket and a removable insert.
- Drawer dimensions do not accommodate a whole cell, or a bin exceeds the available height/print bed; present whole-cell alternatives instead of scaling.
- The output folder is ambiguous, outside the current project, or already holds files with the same names.
- Existing Gridfinity parts use different floor, lip, clearance or height conventions, or an edit would alter shared parameters/components.
- The requested wall leaves no valid inner corner radius or object clearance consumes the floor/walls; explain the geometric conflict.
