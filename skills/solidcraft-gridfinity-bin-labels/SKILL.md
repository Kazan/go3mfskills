# SolidCraft Gridfinity Bin Labels

Embed hardware-icon labels **as 3D objects directly into Gridfinity bin geometry** 
(front wall, lip, label tab, or ledge). The label is a solid, embedded component—
icon and text as actual 3D shapes, not flat inlays. Part of the bin's exterior, 
visible and permanent.

Needs two MCP servers: **solidcraft** and **hardware-icons**. Load their tools 
with tool search first. Always work in the **active** SolidCraft design; the bin 
must already be built.

## Scope and Entry Gate

Use this skill when:
- The active design contains a Gridfinity bin component (name matches `GF Bin*`)
- The bin has built features: `GF Envelope`, `GF Cavity`, `GF Feet`, etc.
- You want the label **permanently embedded as 3D geometry** on the bin's exterior
- You want quick identification of bin contents as actual raised/recessed shapes

**NOT for standalone labels.** If you need an independent 42×14 mm label component 
to place in a grid, use **solidcraft-hardware-label** instead.

## Label location (choose one)

| Location | Best for | 3D embedding | Visibility | Tuning |
|---|---|---|---|---|
| **Front wall above scoop** | M-thread fasteners, most common | Extrude (cut or join) | High | X, Y position on flat wall; icon/text sizing |
| **Finger scoop side wall** | Small fasteners (M3, M4) | Extrude (cut or join) | Medium | Curved surface; icon/text sizing; depth |
| **Label tab back (top)** | Any fastener, **most common** | Extrude (cut or join) on flat ledge | Highest | **Y offset, Z lift, rotation, icon/text ratio** |
| **Front lip edge** | Large fasteners (M8+) | Shallow extrude on thin rim | Medium | X position; compact sizing; icon/text ratio |

## Embedding: 3D Objects, Not Inlays

The label is created as actual 3D geometry embedded in the bin:

| Embedding Type | Result | Depth | Use when |
|---|---|---|---|
| **Join (raised)** | Icon + text protrude from surface | +0.3–0.8 mm | Tactile, embossed look; most readable from across room |
| **Cut (recessed)** | Icon + text cut into surface | −0.3–0.8 mm | Flush, professional look; recessed into bin material |
| **Hybrid** | Icon raised, text cut (or vice versa) | Mixed | Icon prominent, text subtle (or vice versa) |

Default: **Join (raised), 0.5 mm depth** — icon and text protrude as solid shapes.

## Parameters (add if missing)

Document parameters control label sizing and placement. Add these if not already present:

| Parameter | Value | Notes |
|---|---|---|
| `BinLabelEmbeddingDepth` | `0.5 mm` | Extrusion depth (join/cut); 0.3–0.8 mm typical |
| `BinLabelIconScaleFactor` | `1.0` | Icon scaling: 0.8–1.2; tuned per label location |
| `BinLabelTextScaleFactor` | `1.0` | Text scaling: 0.7–1.3; independent of icon |
| `BinLabelIconWidth_mm` | `10 mm` | Target icon width (after scale); 8–14 mm typical |
| `BinLabelTextHeight_mm` | `2.5 mm` | Target text cap height (after scale); 2–4 mm typical |
| **Label Tab Placement (top lid):** | | |
| `BinLabelTab_Y_offset` | `−2 mm` | Y distance from back edge of tab (inboard); tune ±1 mm |
| `BinLabelTab_Z_lift` | `0 mm` | Z lift above tab surface; ±1 mm for subtle raise |
| `BinLabelTab_rotation_deg` | `0` | Rotation around bin's Z axis; 0 or ±90° typical |
| `BinLabelIconTextRatio` | `1.2` | Icon width ÷ text height; 1.0–1.5; controls visual balance |

## Workflow — Sequential Execution Required

⚠️ **Steps 1–8 must execute in strict order. Each step has entry conditions, mandatory 
actions, and exit validation. Do not skip, combine, or abbreviate steps.**

### Step 1: Entry Gate and Location Choice

**Entry condition:** Active SolidCraft design is open and has a Gridfinity bin

**Actions:**
1. Run `component.list` and verify at least one component has name matching `GF Bin*`
2. Inspect that component's features; confirm presence of `GF Envelope`, `GF Cavity`, `GF Feet`
3. If not a Gridfinity bin, ask user to open the correct design
4. If bin is confirmed, run `inspect_design {timeline: "summary", bodies: "names"}`
5. Report to user: "Found Gridfinity bin: [name]. Where would you like the label?"
6. Use `ask_user` form (below) to choose location, embedding type, and sizing

**Ask_user form:**

```
message: "Configure embedded label on Gridfinity bin:"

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
        "Label tab back / top (most prominent, most tunable)",
        "Front lip edge (thin)"
      ],
      "title": "Label location",
      "default": "label_tab_back"
    },
    "embedding_type": {
      "type": "string",
      "enum": [
        "join_raised",
        "cut_recessed",
        "hybrid_icon_raised"
      ],
      "enumNames": [
        "Join (raised, embossed)",
        "Cut (recessed, flush)",
        "Hybrid (icon raised, text cut)"
      ],
      "title": "Embedding type",
      "default": "join_raised"
    },
    "depth_mm": {
      "type": "number",
      "title": "Embedding depth (mm)",
      "description": "0.3 (subtle), 0.5 (standard), 0.7 (pronounced)",
      "default": 0.5
    },
    "icon_text_ratio": {
      "type": "number",
      "title": "Icon-to-text ratio (icon width ÷ text height)",
      "description": "1.0 (balanced), 1.2 (icon-prominent), 1.5 (icon-dominant)",
      "default": 1.2
    }
  }
}
```

**Exit validation:**
- Location, embedding type, depth, and icon/text ratio confirmed
- Bin component verified
- Cannot proceed until all choices confirmed

### Step 2: Resolve Hardware Icon and Size

**Entry condition:** Step 1 complete, location and embedding type chosen

**Actions:**
1. Ask user for hardware type, thread (e.g., `M5`), and length(s)
   - Example inputs: "M5 button-head screw 40mm", "M4 nyloc nut", "M6 hex bolt 85/65"
2. Run `hardware-icons.search_icons` with category, head, drive, thread filters
3. If no match or multiple matches, ask user to clarify
4. Run `hardware-icons.get_icon` with the chosen id; store the SVG
5. **Calculate scaled size:**
   - Target icon width = `BinLabelIconWidth_mm` (from parameters, typically 10 mm)
   - Actual icon width = `BinLabelIconScaleFactor` × target
   - Text cap height = target icon width ÷ `BinLabelIconTextRatio`
   - Example: target 10 mm, ratio 1.2 → icon 10 mm, text 8.3 mm
6. Report to user: "Icon resolved: [name] ([id]), scaled to [W]×[H] mm"

**Exit validation:**
- Exactly one icon id selected
- SVG retrieved and stored
- Scaling calculated and confirmed
- Cannot proceed without valid icon

### Step 3: Tune Placement (Location-Specific Offsets)

**Entry condition:** Step 2 complete, icon resolved and scaled

**Actions:**

Based on `label_location`, determine placement parameters. For **label_tab_back** (most common):

**Label Tab Back (top lid) — Tunable Placement:**
- Coordinate system: Bin's local origin at center; Y runs left-right, Z up
- Tab back is flat horizontal surface at `Z = GF_H − GF_Tab_H/2`
- Icon center Y: `−(GF_YI − BinLabelTab_Y_offset)` (from back edge, inboard)
- Icon center X: `0` (bin centerline, symmetric)
- Icon center Z: `Z_tab + BinLabelTab_Z_lift` (above tab surface)
- **Tuning parameters to ask user:**
  ```
  ask_user: "Fine-tune label placement on tab?"
  - Tab Y offset (inboard from back): −1 to −4 mm [−2 mm default]
  - Tab Z lift (above surface): −1 to +1 mm [0 mm default]
  - Rotation around bin Z: 0, 90, 180, 270° [0° default]
  ```

**Other locations (reference):**
- **Front wall**: YZ plane, offset X = `−GF_XI`; ask Y and Z position
- **Scoop side**: YZ plane on curved surface; ask side (left/right) and Y position
- **Front lip**: YZ plane at edge; ask Y and X position

Report to user: "Placement: [location], offset [params], centered at [X, Y, Z]"

**Exit validation:**
- Placement origin calculated
- All offsets/rotations confirmed suitable for location
- Cannot proceed until geometry fits in chosen location

### Step 4: Activate Bin Component and Create Sketch Plane

**Entry condition:** Step 3 complete, placement calculated

**Actions:**
1. Run `component.activate {component: "GF Bin*"}` to work inside the bin
2. Determine sketch plane based on location (XY for tab back, YZ for front/sides)
3. Run `sketch.create {plane: "[plane]", offset: "[offset]", name: "[bin name] - Label [location]"}`
4. Run `sketch.set_workplane {point: [X_center, Y_center, Z_center], normal: [nx, ny, nz]}`
5. Report to user: "Created sketch plane on [plane] at [offset], center [X, Y, Z]"

**Exit validation:**
- Sketch created and active on correct plane
- Workplane positioned at label center
- Cannot proceed until sketch is ready

### Step 5: Insert Icon SVG and Text as Sketch Geometry

**Entry condition:** Step 4 complete, sketch active

**Actions:**

**A. Insert icon SVG:**
1. Calculate icon scale:
   - Desired width = `BinLabelIconScaleFactor` × `BinLabelIconWidth_mm`
   - SVG original aspect ratio from `get_icon` response
   - If aspect ratio > 1.5: scale to width, else scale to height
2. Run `sketch.insert_svg {text: "[SVG]", at: [X_icon, Y_icon, 0], align: "center", width: [scaled_W], fixed: true}`
3. Run `sketch.finish` (commit icon sketch)
4. Report: "Icon inserted, scaled to [W]×[H] mm"

**B. Insert text:**
1. Text format: `[thread] [lengths with / for ranges]`
   - Examples: `M5 40`, `M4 20/15`, `M6 85/65`
   - Nuts/washers: `M5` only
2. Text cap height = icon width ÷ `BinLabelIconTextRatio`
3. Run `sketch.create {plane: "[plane]", offset: "[offset]", name: "[bin name] - Label text"}`
4. Run `sketch.text {text: "[TEXT]", at: [X_text, Y_text, 0], height: [cap_height], font: "Arial", bold: true, align: "center", vertical_align: "middle"}`
5. Run `sketch.finish` (commit text sketch)
6. Verify text fits location: measure bbox, confirm text width < location width by 2 mm minimum

**Exit validation:**
- Icon sketch has dof 0, solved
- Text sketch has dof 0, solved
- Icon and text both fit location with 2 mm minimum clearance
- Cannot proceed if either sketch has dof > 0 or text overflows

### Step 6: Extrude Icon and Text as 3D Objects

**Entry condition:** Step 5 complete, both sketches created and solved

**Actions:**

**A. Extrude icon:**
```
solid.extrude {
  sketch: "[bin name] - Label [location]",
  distance: BinLabelEmbeddingDepth,
  operation: "[join | cut]",
  targets: ["GF Bin"],
  name: "[bin name] Label icon 3D"
}
```

**B. Extrude text:**
```
solid.extrude {
  sketch: "[bin name] - Label text",
  distance: BinLabelEmbeddingDepth,
  operation: "[join | cut]",
  targets: ["GF Bin"],
  name: "[bin name] Label text 3D"
}
```

For **hybrid** (icon raised, text cut):
- Icon: use `operation: "join"`
- Text: use `operation: "cut"`

**Exit validation:**
- Both extrusions complete with no errors
- Operations applied to GF Bin
- Cannot proceed until both succeed

### Step 7: Inspect and Validate Embedded Label Geometry

**Entry condition:** Step 6 complete, both extrusions applied

**Actions:**

1. **Inspect design:**
   - Run `inspect_design {bodies: "names", timeline: "summary"}`
   - Verify `GF Bin` body still exists and is closed
   - Check for no errors or warnings in timeline
   - Report: "GF Bin closed and valid"

2. **Volume and bbox validation:**
   - Previous volume: `V_before`
   - Current volume: `V_after`
   - Change: `(V_after - V_before) / V_before * 100%`
   - Expected: −0.5% to −2% for cut, +0.1% to +0.5% for join (depending on icon complexity)
   - Report: "Volume change: [X%]"

3. **Measure label geometry:**
   - Icon dimensions: `inspect_design` or `measure` on icon body
   - Text dimensions: measure cap height and bbox
   - Confirm icon and text at specified `BinLabelEmbeddingDepth`
   - Report: "Icon: [W]×[H] mm, Text: [W]×[H] cap height [K] mm, Depth: [D] mm"

4. **Visual check:**
   - Take a screenshot focused on label location
   - Confirm icon and text are visible and readable from multiple angles
   - Confirm embedding (join/cut) looks correct—no gaps, flush edges
   - Report: "Visual inspection passed"

**Exit validation:**
- GF Bin closed and valid
- Volume change within expected range
- Label geometry measurements match specification
- Screenshot confirms visual placement and embedding quality
- Cannot proceed until all checks pass

### Step 8: Save and Export

**Entry condition:** Step 7 complete and validated

**Actions:**

1. **Save CAD:**
   - Run `save` (no path; uses existing file)
   - Verify file saved successfully
   - Report: "Design saved: [file path]"

2. **Export 3MF (recommended):**
   - Run `export {format: "3mf", bodies: ["GF Bin"], path: "[project]/gridfinity/[bin name]/[bin name]-embedded-label.3mf"}`
   - Verify file created
   - Report: "3MF exported: [file path], size: [MB]"

3. **Document label spec:**
   - Record label text, icon id, location, embedding type, depth
   - Save parameters used to a comment or document header
   - Example: `Label: M5 40mm button-head, Label Tab Back, Join 0.5mm, Icon 10mm, Text 8.3mm, Ratio 1.2`

**Exit validation:**
- CAD file saved
- 3MF exported (if requested)
- Label spec documented
- Workflow complete

## Completion and Final Report

Upon passing all 8 steps, provide structured summary:

```
✓ Gridfinity Bin Label Embedded Successfully

Bin:
  - Name: [bin name]
  - Label location: [location]
  - Embedding type: [join (raised) | cut (recessed) | hybrid]
  - Embedding depth: [depth] mm

Label Content:
  - Hardware: [type, thread, length(s)]
  - Icon: [name] ([id]), scaled to [W]×[H] mm
  - Text: [text], cap height [K] mm
  - Icon/text ratio: [ratio]

Placement (Label Tab Back example):
  - Position: X=0 (centered), Y=[offset] mm from back, Z=[lift] mm above surface
  - Rotation: [angle]°

Verification:
  - GF Bin body: closed, valid  ✓
  - Volume change: [X%]  ✓
  - Sketch dof: 0 (both)  ✓
  - Timeline: no errors  ✓
  - Visual inspection: 3D objects embedded correctly  ✓
  - Embedding quality: [join/cut] flush, no gaps  ✓

Files:
  - CAD: [path]/[name].sc
  - 3MF: [path]/[name]-embedded-label.3mf

Ready for printing. Label is embedded as 3D geometry in bin; no separate component.
```

## Ask before proceeding when

- The active design has no Gridfinity bin (ask user to open the correct design)
- Hardware type is ambiguous (ask for clarification)
- Icon search returns no match or multiple matches (ask user to pick)
- **Icon/text sizing would be unbalanced** (ask user to adjust `BinLabelIconTextRatio`)
- **For label_tab_back location:** Ask user to tune placement offsets:
  - Tab Y offset (inboard distance): default −2 mm, offer ±1 mm range
  - Tab Z lift (above surface): default 0 mm, offer ±1 mm range
  - Rotation around bin Z: default 0°, offer 0, 90, 180, 270°
- Text overflows the available space (ask user to shorten text or reduce ratio)
- Bin body has errors or warnings (ask user to fix bin first)
- The user has not confirmed location, embedding type, depth, and icon/text ratio (ask again)

## Do not

- Create a separate `Label NN` component (this skill embeds, not components)
- Add a backing plate, border, or separate frame (direct embedded geometry only)
- Proceed with extrude if sketches have dof > 0 (fully constrain first)
- Skip validation checks (inspect, measure, and screenshot after each major operation)
- Silently adjust icon or text size without asking user
- Silently adjust placement tuning parameters without asking user (especially for label tab)
- Proceed if bin body is not closed or has errors
- Use cut-only embedding on curved surfaces (use join or hybrid on scoop side wall)
- Embed at depth > 0.8 mm (risk of weakening bin wall)
- Proceed if icon and text overlap (minimum 2 mm clearance required)

## Icon/Text Sizing Guide

The **icon/text ratio** (`BinLabelIconTextRatio`) controls visual balance:

| Ratio | Icon Width | Text Cap Height | Use case |
|---|---|---|---|
| **1.0** | 10 mm | 10 mm | Balanced, equal prominence |
| **1.2** | 10 mm | 8.3 mm | Icon-primary (most common) |
| **1.5** | 10 mm | 6.7 mm | Icon-dominant; small text |
| **0.8** | 10 mm | 12.5 mm | Text-primary; small icon (rare) |

**Scaling factors** (independent):
- `BinLabelIconScaleFactor`: 0.8–1.2 (smaller/larger icon)
- `BinLabelTextScaleFactor`: 0.7–1.3 (smaller/larger text, independent of icon)

Apply both before ratio calculation:
```
Final icon width = BinLabelIconWidth_mm × BinLabelIconScaleFactor
Final text height = (icon width ÷ BinLabelIconTextRatio) × BinLabelTextScaleFactor
```

## Label Tab Placement Tuning (Most Common Use Case)

For **label_tab_back** location, three parameters control placement:

| Parameter | Range | Default | Effect |
|---|---|---|---|
| `BinLabelTab_Y_offset` | −1 to −4 mm | −2 mm | Distance inboard from back edge of tab (more negative = farther back) |
| `BinLabelTab_Z_lift` | −1 to +1 mm | 0 mm | Vertical lift above tab surface; +0.5 mm for subtle raise, 0 for flush |
| `BinLabelTab_rotation_deg` | 0, 90, 180, 270 | 0° | Rotation around bin's Z axis (0° = text reads left-to-right) |

**Examples:**
- **Flush, centered, horizontal:** Y offset −2 mm, Z lift 0 mm, rotation 0°
- **Subtle raised, inboard, horizontal:** Y offset −3 mm, Z lift 0.5 mm, rotation 0°
- **Flush, inboard, rotated 90°:** Y offset −3 mm, Z lift 0 mm, rotation 90° (sideways text)

## References

- **Gridfinity geometry:** See `go-3mf/SKILL.md` for GF_* parameter contracts
- **Hardware icons:** See `hardware-icons` MCP for available icon ids and sizes
- **SolidCraft recipes:** See `solidcraft-gridfinity-bin-labels/REFERENCE.md` for exact batch commands
