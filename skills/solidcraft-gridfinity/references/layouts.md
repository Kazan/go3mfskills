# Drawer fitting and part placement

Read [geometry.md](geometry.md) for footprint and height datums. Obtain the
drawer's **usable internal** width D_X, depth D_Y and height D_Z, not external
dimensions. Account for runners, handles, taper and the narrowest measured
cross-section. Confirm an edge clearance g, usable print-bed dimensions, and
whether leftover space should be empty or filled with non-grid borders.
Do not assume a printer model or printable bed from the slicer brand.

## Fit whole cells

For symmetric edge clearance g >= 0:

```
usableX = D_X - 2*g
usableY = D_Y - 2*g
NX = floor(usableX / 42)
NY = floor(usableY / 42)
leftX = usableX - 42*NX
leftY = usableY - 42*NY
```

Require finite positive drawer dimensions, NX/NY >= 1, and nonnegative
remainders. If no cell fits, explain the conflict and ask for another
orientation/location; do not return a zero-cell grid as success.

For a centred grid, its lower-left corner is
`((D_X - 42*NX)/2, (D_Y - 42*NY)/2)`. Thus the actual empty border on each
side is g + left/2. A corner-aligned grid begins at (g,g), leaving the
remaining space on the opposite sides. Confirm which placement the user wants.
Optional fillers occupy the remainder outside the socket grid; their widths
are not fractional Gridfinity cells. Keep 42 mm socket pitch.

Example, independently checked:

- Drawer 310 x 450, g = 1 -> 7 x 10 cells, grid 294 x 420.
- Usable remainder = 14 x 28.
- Centred grid lower-left = (8,15), total empty borders 8 and 15.
- Optional filler widths within the 1 mm edge gaps are 7 and 14 per side.

## Allocate bins without moving the grid

Use integer cell coordinates, not an arbitrary packing distance. Let (u,v)
be the grid's lower-left corner in drawer coordinates. A bin spanning
(nx,ny) cells, beginning at column c and row r, has centre:

`(u + 42*(c + nx/2), v + 42*(r + ny/2))`.

Require 0 <= c, 0 <= r, c+nx <= NX and r+ny <= NY. Reserve every covered
cell in an occupancy table; reject overlaps before modeling. A bin's 0.25 mm
per-side inset is already included in its local footprint, so adjacent bins
leave a 0.5 mm gap. Do not add another 0.5 to occurrence placement.
Place the centred baseplate at `(u + 21*NX, v + 21*NY)`.

Create/activate root components for independently printable parts. Capture
the occurrence id returned by `component.create`; do not guess `:1` names.
After returning to component 0, use
`occurrence.move {occurrence:<id>, to:{position:[x,y,z]}}` for absolute
placement. A grounded occurrence refuses movement; explicitly unground it
or use `move_grounded:true` only for the part being intentionally placed.
Inspect the resulting transform and check `reverted`/warnings.
Nested transforms need their parent frame handled explicitly; the recipes
avoid this by creating parts at parent 0.

## Height and print-bed budget

For backing B and wall height H, nominal assembly height is
`B + 5 - 4.75 + H`. Add a separately specified lip, object projection, and
chosen headroom. Require assembly top plus headroom <= usable drawer height.
A HU 3 open bin on a B 1 plate reaches 22.25 mm at the nominal clearance datum,
not 27 mm (adding the full plate height double-counts the foot engagement).

For a whole bin, check 42*nx - 0.5 by 42*ny - 0.5 against the usable bed,
allowing for brim/print margins. For a plate tile, check 42*nx by 42*ny,
plus any outside border or connectors. Test a 90-degree rotation as well.
Split oversized baseplates on whole-cell boundaries; never scale them.
Tile counts must sum to the original grid, preserve cell-centre coordinates,
and keep each tile printable. Report unmodeled connectors/borders rather than
implying that arithmetic alone has built them. Do not split a bin through
compartments or feet without agreeing on an assembly method.

## Verify and deliver

- Check numeric cell allocations and world bboxes against drawer limits;
  images alone do not verify fit.
- Check expected gaps, no overlapping allocated cells, and no interference
  between neighboring parts at their intended placements.
- Verify assembled height separately from each part's local height.
- Keep an assembly placement for CAD, but export separately printable parts
  with their own bottoms on Z 0 and an explicit body list.
- Report grid count, edge gaps/remainders, bin allocation, tile sizes,
  assembled height and which layout/CAD/physical checks remain outstanding.
