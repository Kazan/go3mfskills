# SolidCraft Gridfinity Bin Labels

Embed hardware-icon labels **directly into Gridfinity bin geometry** (front wall, 
lip, or ledge), with no backing plate. The label becomes part of the bin's exterior, 
visible and permanent.

Needs two MCP servers: **solidcraft** and **hardware-icons**. Load their tools 
with tool search first. Always work in the **active** SolidCraft design; the bin 
must already be built.

## Scope and Entry Gate

Use this skill when:
- The active design contains a Gridfinity bin component (name matches `GF Bin*`)
- The bin has built features: `GF Envelope`, `GF Cavity`, `GF Feet`, etc.
- You want the label permanently embedded on the bin's exterior (not a separate component)
- You want quick identification of bin contents without a separate labeled part

**NOT for standalone labels.** If you need an independent 42×14 mm label component 
to place in a grid, use **solidcraft-hardware-label** instead.

## Label location (choose one)

| Location | Best for | Embedding method | Visibility | Notes |
|---|---|---|---|---|
| **Front wall above scoop** | M-thread fasteners, most common | Cut pocket | High | Icon/text above the curved finger scoop; natural eye level when looking at bin |
| **Finger scoop side wall** | Small fasteners (M3, M4) | Cut pocket or surface relief | Medium | Left or right edge of scoop curve; compact, doesn't interfere with scoop function |
| **Label tab back (top)** | Any fastener | Surface relief or join | Highest | Flat ledge at back of bin; most prominent when bin is in a drawer looking back |
| **Front lip edge** | Large fasteners (M8+) | Shallow cut or engraved | Medium | Thin inlay on front rim; visible from above when looking into bin |

## Embedding method

| Method | Icon | Text | Finish | Use when |
|---|---|---|---|---|
| **Cut pocket** (extrude with operation: "cut") | Recessed 0.3–0.5 mm | Recessed 0.3–0.5 mm | Professional, tactile | Standard; works on flat or gentle curves |
| **Surface relief** (extrude with operation: "join") | Raised 0.3–0.5 mm | Raised 0.3–0.5 mm | Embossed look | Less common; raised text can catch on bin when stacking |
| **Engraved** (cut very shallow, 0.2 mm) | Thin lines | Thin lines | Subtle, clean | Small text or fine icons; requires accurate depth control |

Default: **cut pocket**, 0.4 mm depth.

## Parameters (add if missing)

Document parameters control the label geometry. Add these if not already present:

| Parameter | Value | Notes |
|---|---|---|
| `BinLabelDepth` | `0.4 mm` | Pocket depth (or relief height) |
| `BinLabelIconWidth` | `12 mm` | Max icon width before scaling |
| `BinLabelIconHeight` | `8 mm` | Max icon height before scaling |
| `BinLabelTextHeight` | `3 mm` | Cap height for label text (can shrink to 2 mm if needed) |

## Workflow — Sequential Execution Required

⚠️ **Steps 1–7 must execute in strict order. Each step has entry conditions, mandatory 
actions, and exit validation. Do not skip, combine, or abbreviate steps.**

### Step 1: Entry Gate and Location Choice

**Entry condition:** Active SolidCraft design is open and has a Gridfinity bin

**Actions:**
1. Run `component.list` and verify at least one component has name matching `GF Bin*`
2. Inspect that component's features; confirm presence of `GF Envelope`, `GF Cavity`, `GF Feet`
3. If not a Gridfinity bin, ask user to open the correct design
4. If bin is confirmed, run `inspect_design {timeline: "summary", bodies: "names"}`
5. Report to user: "Found Gridfinity bin: [name]. Where would you like the label?"
6. Use `ask_user` form (below) to choose location

**Ask_user form:**

```
message: "Choose where to embed the label on the Gridfinity bin:"

requestedSchema: {
  "properties": {
    "label_location": {
      "type": "string",
      "enum": [
        "front_wall_above_scoop",
        "scoop_side",
        "label_tab_back",
        "front_lip_edge"
      ],
      "enumNames": [
        "Front wall above scoop (most common)",
        "Scoop side wall (compact)",
        "Label tab back / top (most prominent)",
        "Front lip edge (thin)"
      ],
      "title": "Label location",
      "default": "front_wall_above_scoop"
    },
    "embedding_method": {
      "type": "string",
      "enum": [
        "cut_pocket",
        "surface_relief",
        "engraved"
      ],
      "enumNames": [
        "Cut pocket (recessed, standard)",
        "Surface relief (embossed)",
        "Engraved (very shallow, subtle)"
      ],
      "title": "Embedding method",
      "default": "cut_pocket"
    },
    "depth_mm": {
      "type": "number",
      "title": "Depth (mm)",
      "description": "Pocket/relief/engraved depth: 0.4 (standard), 0.3 (subtle), 0.5 (pronounced), or 0.2 (engraved)",
      "default": 0.4
    }
  }
}
```

**Exit validation:**
- Location and method chosen and confirmed
- Bin component verified
- Cannot proceed until confirmed

### Step 2: Resolve Hardware Icon

**Entry condition:** Step 1 complete, location and method chosen

**Actions:**
1. Ask user for hardware type, thread (e.g., `M5`), and length(s)
   - Example inputs: "M5 button-head screw 40mm", "M4 nyloc nut", "M6 hex bolt 85/65"
2. Run `hardware-icons.search_icons` with category, head, drive, thread filters
3. If no match or multiple matches, ask user to clarify
4. Run `hardware-icons.get_icon` with the chosen id; store the SVG
5. Report to user: "Icon resolved: [name] ([id])"

**Exit validation:**
- Exactly one icon id selected
- SVG retrieved and stored (use the `svg` string from get_icon)
- Cannot proceed without valid icon

### Step 3: Calculate Label Placement on Bin

**Entry condition:** Step 2 complete, icon resolved

**Actions:**

Based on `label_location` and bin geometry, calculate the placement origin (sketch plane, offset):

**Front wall above scoop:**
- Plane: YZ (looking at front)
- Offset: X = `-GF_XI` (bin's inner wall at front)
- Target sketch Y: 7 mm (bottom of cavity, above scoop)
- Icon center: Y ≈ 15–20 mm (above scoop radius)
- Text baseline: Y ≈ 10 mm (below icon)

**Scoop side wall:**
- Plane: YZ
- Offset: X = `-GF_XI + 5` (5 mm inboard from front)
- Target sketch Y: 7 + GF_Scoop_R/2 (mid-height of scoop)
- Smaller scale: icon 8×5 mm, text 2 mm cap height

**Label tab back:**
- Plane: XY (looking down)
- Offset: Z = `GF_H - GF_Tab_H / 2` (mid-height of tab ledge)
- Target sketch Y: `GF_YI - 2` (inboard 2 mm from back rim)
- Icon center: X ≈ 0 (bin center)
- Larger scale: icon 12×8 mm, text 3.5 mm cap height

**Front lip edge:**
- Plane: YZ
- Offset: X = `GF_L / 2 - 1` (1 mm inboard from front edge)
- Target sketch Y: 7 mm (bottom of cavity)
- Thin icon: 10×6 mm, text 2 mm cap height

Report to user: "Placement: sketch plane [plane], offset [value], estimated center [X, Y, Z]"

**Exit validation:**
- Placement origin calculated
- Sketch plane and offset confirmed suitable
- Cannot proceed until geometry fits in chosen location

### Step 4: Activate Bin Component and Create Label Sketch

**Entry condition:** Step 3 complete, placement calculated

**Actions:**
1. Run `component.activate {component: "GF Bin*"}` to work inside the bin
2. Run `sketch.create {plane: "[plane]", offset: "[offset]", name: "[bin name] - Label sketch"}`
3. Report to user: "Created sketch on [plane] at offset [value]"

**Exit validation:**
- Sketch created and active
- Cannot proceed until sketch is ready

### Step 5: Insert Icon and Text into Sketch

**Entry condition:** Step 4 complete, sketch active

**Actions:**

**A. Insert icon SVG:**
1. Calculate icon scale to fit `BinLabelIconWidth` × `BinLabelIconHeight`
   - If icon aspect ratio > 1.5625: use `width` parameter, else use `height`
   - Example: button-head screw is 17.6 × 10 mm → scale to width 12 mm
2. Run `sketch.insert_svg {text: "[SVG]", at: [X_icon, Y_icon], align: "center", height: 8, fixed: true}`
3. Run `sketch.finish`
4. Report: "Icon inserted, scaled to [width] × [height] mm"

**B. Insert text:**
1. Text format: `[thread] [lengths with / for ranges]`
   - Examples: `M5 40`, `M4 20/15`, `M6 85/65`
   - Nuts/washers: `M5` only
2. Run `sketch.create {plane: "[plane]", offset: "[offset]", name: "[bin name] - Label text"}`
3. Run `sketch.text {text: "[TEXT]", at: [X_text, Y_text], height: BinLabelTextHeight, font: "Arial", bold: true, align: "left", vertical_align: "middle"}`
4. Run `sketch.finish`
5. Measure text bbox (see Step 6); if text overflows location, reduce cap height to 2 mm and retry

**Exit validation:**
- Icon sketch has dof 0, solved
- Text sketch has dof 0, solved
- Icon and text fit within chosen location boundary
- Cannot proceed if text overflows

### Step 6: Extrude Label into Bin and Validate

**Entry condition:** Step 5 complete, both sketches created and solved

**Actions:**

1. **Extrude icon:**
   ```
   solid.extrude {
     sketch: "[bin name] - Label sketch",
     distance: BinLabelDepth,
     operation: "[cut | join]",
     targets: ["GF Bin"],
     name: "[bin name] Label icon"
   }
   ```

2. **Extrude text:**
   ```
   solid.extrude {
     sketch: "[bin name] - Label text",
     distance: BinLabelDepth,
     operation: "[cut | join]",
     targets: ["GF Bin"],
     name: "[bin name] Label text"
   }
   ```

3. **Inspect and validate:**
   - Run `inspect_design {bodies: "names", timeline: "summary"}`
   - Verify `GF Bin` body still exists and is closed
   - Check for no errors or warnings in timeline
   - Report volume and bbox change (should be modest, −0.3% to −0.8% for cut)

4. **Visual check:**
   - Take a screenshot with view focused on the label location
   - Confirm icon and text are visible and positioned correctly
   - Report to user with screenshot

**Exit validation:**
- Label extrusions complete with no errors
- GF Bin body remains closed and valid
- Geometric changes are as expected (small volume loss)
- Screenshot confirms visual placement
- Cannot proceed until validated

### Step 7: Save and Export

**Entry condition:** Step 6 complete and validated

**Actions:**

1. **Save CAD:**
   - Run `save` (no path; uses existing file)
   - Verify file saved successfully
   - Report: "Design saved"

2. **Export 3MF (optional, recommended):**
   - Run `file.export {format: "3mf", bodies: ["GF Bin"], path: "[project]/gridfinity/[bin name]/[bin name]-labeled.3mf"}`
   - Verify file created
   - Report path and file size

**Exit validation:**
- CAD file saved
- 3MF exported (if requested)
- Cannot proceed (workflow complete)

## Completion and Final Report

Upon passing all 7 steps, provide structured summary:

```
✓ Gridfinity Bin Label Embedded Successfully

Bin:
  - Name: [bin name]
  - Label location: [location]
  - Embedding method: [cut pocket | surface relief | engraved]
  - Depth: [depth] mm

Label Content:
  - Hardware: [type, thread, length(s)]
  - Icon: [name] ([id])
  - Text: [text]

Verification:
  - GF Bin body: closed, valid  ✓
  - Volume change: [−X%]  ✓
  - Sketch dof: 0 (both)  ✓
  - Timeline: no errors  ✓
  - Visual placement: confirmed  ✓

Files:
  - CAD: [path]/[name].sc
  - 3MF: [path]/[name]-labeled.3mf

Ready for printing. Label is embedded in bin geometry; no separate component.
```

## Ask before proceeding when

- The active design has no Gridfinity bin (ask user to open the correct design)
- Hardware type is ambiguous (ask for clarification)
- Icon search returns no match or multiple matches (ask user to pick)
- Calculated label placement would overlap existing features (suggest alternative location)
- Text overflows the available space even at 2 mm cap height (ask user to shorten text)
- Bin body has errors or warnings (ask user to fix bin first)
- The user has not confirmed location and embedding method (ask again)

## Do not

- Create a separate `Label NN` component (this skill embeds, not components)
- Add a backing plate or frame (direct inlay only)
- Proceed with extrude if sketches have dof > 0 (fully constrain first)
- Skip validation checks (inspect and screenshot after each major operation)
- Silently reduce text height (ask user first)
- Proceed if bin body is not closed or has errors

## References

- **Gridfinity geometry:** See `go-3mf/SKILL.md` for GF_* parameter contracts
- **Hardware icons:** See `hardware-icons` MCP for available icon ids and sizes
- **SolidCraft recipes:** See `solidcraft-gridfinity-bin-labels/REFERENCE.md` for exact batch commands
