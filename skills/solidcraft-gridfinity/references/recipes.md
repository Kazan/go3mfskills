# SolidCraft modeling recipes

Load `skill_reference {skill:"solidcraft-modeling", file:"reference.md"}` for
current tool semantics. These recipes use command shapes checked against the
live command contracts and executed in SolidCraft. If a command is absent or
its contract differs, use `describe_command` for that command, not a full
catalog dump. Do not invent replacement command names.

Read [geometry.md](geometry.md) first. Each JSON array below is the `commands`
value of `batch {commands:[...], verbose:false}`. Stages refer to the same
part; namespace names consistently for additional parts.

## 1. Parameters and bin envelope

Example: 2 x 2, HU 3. Substitute requested NX/NY/HU after validating integers.
Add only missing parameters with matching ownership; do not silently reuse a
same-named parameter with another value. P must remain 42 mm for this recipe.

```json
[
 {"command":"parameters.add","params":{"name":"GF_NX","expression":"2","unit":""}},
 {"command":"parameters.add","params":{"name":"GF_NY","expression":"2","unit":""}},
 {"command":"parameters.add","params":{"name":"GF_HU","expression":"3","unit":""}},
 {"command":"parameters.add","params":{"name":"GF_Pitch","expression":"42 mm"}},
 {"command":"parameters.add","params":{"name":"GF_Wall","expression":"1.2 mm"}},
 {"command":"parameters.add","params":{"name":"GF_L","expression":"GF_NX*GF_Pitch-0.5 mm"}},
 {"command":"parameters.add","params":{"name":"GF_W","expression":"GF_NY*GF_Pitch-0.5 mm"}},
 {"command":"parameters.add","params":{"name":"GF_H","expression":"GF_HU*7 mm"}},
 {"command":"parameters.add","params":{"name":"GF_X0","expression":"-GF_Pitch*(GF_NX-1)/2"}},
 {"command":"parameters.add","params":{"name":"GF_Y0","expression":"-GF_Pitch*(GF_NY-1)/2"}},
 {"command":"component.create","params":{"name":"GF Bin 01","parent":0,"activate":true}},
 {"command":"sketch.create","params":{"plane":"XY","offset":4.75,"name":"GF Outer"}},
 {"command":"sketch.rectangle.rounded","params":{"p0":["-GF_L/2","-GF_W/2"],"p1":["GF_L/2","GF_W/2"],"radius":"3.75 mm"}},
 {"command":"sketch.finish","params":{}},
 {"command":"solid.extrude","params":{"sketch":"GF Outer","distance":"GF_H-4.75 mm","operation":"new","name":"GF Envelope","body_name":"GF Bin"}},
 {"command":"sketch.create","params":{"plane":"XY","offset":7,"name":"GF Interior"}},
 {"command":"sketch.rectangle.rounded","params":{"p0":["-GF_L/2+GF_Wall","-GF_W/2+GF_Wall"],"p1":["GF_L/2-GF_Wall","GF_W/2-GF_Wall"],"radius":"3.75 mm-GF_Wall"}},
 {"command":"sketch.finish","params":{}},
 {"command":"solid.extrude","params":{"sketch":"GF Interior","distance":"GF_H-7 mm","operation":"cut","targets":["GF Bin"],"name":"GF Cavity"}}
]
```

For an integral object insert, omit the Interior sketch and Cavity cut,
leaving a solid envelope. Build the same feet in the next stage.
An explicit cavity cut preserves the independent floor datum; shelling the
whole foot/lofted assembly would not.

## 2. Bin mating feet

Build downward from the envelope so every joined stage touches the bin.
The seed occupies the first cell at (GF_X0, GF_Y0).

```json
[
 {"command":"sketch.create","params":{"plane":"XY","offset":4.75,"name":"GF Foot top"}},
 {"command":"sketch.rectangle.rounded","params":{"p0":["GF_X0-20.75 mm","GF_Y0-20.75 mm"],"p1":["GF_X0+20.75 mm","GF_Y0+20.75 mm"],"radius":"3.75 mm"}},
 {"command":"sketch.finish","params":{}},
 {"command":"sketch.create","params":{"plane":"XY","offset":2.6,"name":"GF Foot shoulder"}},
 {"command":"sketch.rectangle.rounded","params":{"p0":["GF_X0-18.6 mm","GF_Y0-18.6 mm"],"p1":["GF_X0+18.6 mm","GF_Y0+18.6 mm"],"radius":"1.6 mm"}},
 {"command":"sketch.finish","params":{}},
 {"command":"solid.loft","params":{"sections":[{"sketch":"GF Foot top"},{"sketch":"GF Foot shoulder"}],"operation":"join","targets":["GF Bin"],"name":"GF Foot upper"}},
 {"command":"sketch.create","params":{"plane":"XY","offset":0.8,"name":"GF Foot waist"}},
 {"command":"sketch.rectangle.rounded","params":{"p0":["GF_X0-18.6 mm","GF_Y0-18.6 mm"],"p1":["GF_X0+18.6 mm","GF_Y0+18.6 mm"],"radius":"1.6 mm"}},
 {"command":"sketch.finish","params":{}},
 {"command":"solid.extrude","params":{"sketch":"GF Foot waist","distance":1.8,"operation":"join","targets":["GF Bin"],"name":"GF Foot band"}},
 {"command":"sketch.create","params":{"plane":"XY","offset":0,"name":"GF Foot bottom"}},
 {"command":"sketch.rectangle.rounded","params":{"p0":["GF_X0-17.8 mm","GF_Y0-17.8 mm"],"p1":["GF_X0+17.8 mm","GF_Y0+17.8 mm"],"radius":"0.8 mm"}},
 {"command":"sketch.finish","params":{}},
 {"command":"solid.loft","params":{"sections":[{"sketch":"GF Foot waist"},{"sketch":"GF Foot bottom"}],"operation":"join","targets":["GF Bin"],"name":"GF Foot lower"}},
 {"command":"solid.pattern.rectangular","params":{"features":["GF Foot upper","GF Foot band","GF Foot lower"],"dir1":[1,0,0],"count1":"GF_NX","spacing1":"GF_Pitch","dir2":[0,1,0],"count2":"GF_NY","spacing2":"GF_Pitch","name":"GF Feet"}}
]
```

Counts include the original seed; count 1 is supported. Pattern the three
original features together, not an already-patterned feature. Measure
`inspect.measure {bodies:["GF Bin"]}`; there must still be one closed body.

## 2b. Finger scoop and label tab (optional)

Build only the features the user chose in the Bin options form. Both are
profiles on a YZ sketch at X = -GF_XI (sketch x = world Y, sketch y = world Z),
extruded 2*GF_XI across the inner length and joined to the bin. The profiles
follow gridfinity-rebuilt-openscad `_compartment_scoop` and `TAB_POLYGON` at
the same pinned commit as geometry.md. Activate the bin's component first.

Shared parameters (add once):

```json
[
 {"command":"parameters.add","params":{"name":"GF_Depth","expression":"GF_H-7 mm"}},
 {"command":"parameters.add","params":{"name":"GF_XI","expression":"GF_L/2-GF_Wall"}},
 {"command":"parameters.add","params":{"name":"GF_YI","expression":"GF_W/2-GF_Wall"}}
]
```

**Scoop.** Front (-Y) wall, quarter-round radius `GF_Scoop * GF_Depth / 2`.
Require 0 < GF_Scoop <= 1. Run the lines, then the arc with the point ids the
line reply returned (p1 and p3 in a fresh sketch):

```json
[
 {"command":"parameters.add","params":{"name":"GF_Scoop","expression":"1","unit":""}},
 {"command":"parameters.add","params":{"name":"GF_Scoop_R","expression":"GF_Scoop*GF_Depth/2"}},
 {"command":"sketch.create","params":{"plane":"YZ","offset":"-GF_XI","name":"GF Scoop profile"}},
 {"command":"sketch.line","params":{"points":[["-GF_YI","7 mm+GF_Scoop_R"],["-GF_YI","7 mm"],["-GF_YI+GF_Scoop_R","7 mm"]]}}
]
```

```json
[
 {"command":"sketch.arc.center_point","params":{"center":["-GF_YI+GF_Scoop_R","7 mm+GF_Scoop_R"],"start":"p3","end":"p1","clockwise":true}},
 {"command":"sketch.finish","params":{}},
 {"command":"solid.extrude","params":{"sketch":"GF Scoop profile","distance":"2*GF_XI","operation":"join","targets":["GF Bin"],"name":"GF Scoop"}}
]
```

The sketch must report dof 0. GF_Scoop = 0 gives a degenerate profile: to
remove an existing scoop, suppress the feature instead.

**Label tab.** Back (+Y) wall, flush with the rim, 36° underside, 1.2 mm lip:

```json
[
 {"command":"parameters.add","params":{"name":"GF_Tab_D","expression":"15.85 mm"}},
 {"command":"parameters.add","params":{"name":"GF_Tab_H","expression":"tan(36 deg)*GF_Tab_D+1.2 mm"}},
 {"command":"sketch.create","params":{"plane":"YZ","offset":"-GF_XI","name":"GF Tab profile"}},
 {"command":"sketch.line","params":{"closed":true,"points":[["GF_YI","GF_H-GF_Tab_H"],["GF_YI","GF_H"],["GF_YI-GF_Tab_D","GF_H"],["GF_YI-GF_Tab_D","GF_H-1.2 mm"]]}},
 {"command":"sketch.finish","params":{}},
 {"command":"solid.extrude","params":{"sketch":"GF Tab profile","distance":"2*GF_XI","operation":"join","targets":["GF Bin"],"name":"GF Label tab"}}
]
```

GF_Tab_H is 12.716 mm, so the tab needs GF_Depth > GF_Tab_H (HU >= 3).

**Expected volume.** Each feature adds `2*GF_XI * A` minus the part of its
profile that lies outside the rounded inner corners (radius 3.75 - wall) at
both ends. The profile areas are `A_scoop = R^2 (1 - pi/4)` and
`A_tab = D*Htab - D*(Htab - 1.2)/2`. Integrate the corner term numerically
over the profile height as a function of distance from the wall; do not drop
it, as it is about 0.5% of each feature. The formula assumes the scoop and
tab do not meet. They can meet when `R + 15.85 > 2*GF_YI` and the scoop top
`7 + R` is above the tab bottom `GF_H - GF_Tab_H` (NY = 1 with HU <= 4).
Then subtract their intersection, or check the volume with a section instead.

With dividers along X (rows), the scoop and tab are on the outer front and
back walls only. A per-compartment scoop needs its own recipe. Dividers
along Y cross both features; compute the union rather than adding volumes.

## 3. Baseplate envelope and socket

Use BP_NX/BP_NY as independent unitless counts, BP_Floor = 1 mm,
BP_L = BP_NX * GF_Pitch, BP_W = BP_NY * GF_Pitch,
BP_T = BP_Floor + 5 mm, BP_X0 = -GF_Pitch*(BP_NX-1)/2 and
BP_Y0 = -GF_Pitch*(BP_NY-1)/2. Add GF_Pitch = 42 mm if not already present
and owned by this project. All BP length parameters use mm.

Create an activated component at parent 0. Draw `BP Outer` on XY at Z 0
with p0 = ["-BP_L/2","-BP_W/2"], p1 = ["BP_L/2","BP_W/2"], radius = "4 mm";
finish, then `solid.extrude` distance "BP_T", operation "new",
name "BP Envelope", body_name "BP Plate". This is the same envelope command
sequence as stage 1 with the substitutions above.

```json
[
 {"command":"sketch.create","params":{"plane":"XY","offset":"BP_T","name":"BP Socket top"}},
 {"command":"sketch.rectangle.rounded","params":{"p0":["BP_X0-21 mm","BP_Y0-21 mm"],"p1":["BP_X0+21 mm","BP_Y0+21 mm"],"radius":"4 mm"}},
 {"command":"sketch.finish","params":{}},
 {"command":"sketch.create","params":{"plane":"XY","offset":"BP_Floor+2.85 mm","name":"BP Socket shoulder"}},
 {"command":"sketch.rectangle.rounded","params":{"p0":["BP_X0-18.85 mm","BP_Y0-18.85 mm"],"p1":["BP_X0+18.85 mm","BP_Y0+18.85 mm"],"radius":"1.85 mm"}},
 {"command":"sketch.finish","params":{}},
 {"command":"solid.loft","params":{"sections":[{"sketch":"BP Socket top"},{"sketch":"BP Socket shoulder"}],"operation":"cut","targets":["BP Plate"],"name":"BP Socket upper"}},
 {"command":"sketch.create","params":{"plane":"XY","offset":"BP_Floor+1.05 mm","name":"BP Socket waist"}},
 {"command":"sketch.rectangle.rounded","params":{"p0":["BP_X0-18.85 mm","BP_Y0-18.85 mm"],"p1":["BP_X0+18.85 mm","BP_Y0+18.85 mm"],"radius":"1.85 mm"}},
 {"command":"sketch.finish","params":{}},
 {"command":"solid.extrude","params":{"sketch":"BP Socket waist","distance":1.8,"operation":"cut","targets":["BP Plate"],"name":"BP Socket band"}},
 {"command":"sketch.create","params":{"plane":"XY","offset":"BP_Floor+0.35 mm","name":"BP Socket bottom"}},
 {"command":"sketch.rectangle.rounded","params":{"p0":["BP_X0-18.15 mm","BP_Y0-18.15 mm"],"p1":["BP_X0+18.15 mm","BP_Y0+18.15 mm"],"radius":"1.15 mm"}},
 {"command":"sketch.finish","params":{}},
 {"command":"solid.loft","params":{"sections":[{"sketch":"BP Socket waist"},{"sketch":"BP Socket bottom"}],"operation":"cut","targets":["BP Plate"],"name":"BP Socket lower"}},
 {"command":"solid.extrude","params":{"sketch":"BP Socket bottom","direction":"negative","distance":0.35,"operation":"cut","targets":["BP Plate"],"name":"BP Socket relief"}},
 {"command":"solid.pattern.rectangular","params":{"features":["BP Socket upper","BP Socket band","BP Socket lower","BP Socket relief"],"dir1":[1,0,0],"count1":"BP_NX","spacing1":"GF_Pitch","dir2":[0,1,0],"count2":"BP_NY","spacing2":"GF_Pitch","name":"BP Sockets"}}
]
```

Measure only BP Plate; all cuts must remove material and preserve the backing.

## 4. Dividers

Activate the bin's component. For one centred divider across Y:

```json
[
 {"command":"solid.box","params":{"length":"GF_Wall","width":"GF_W-GF_Wall","height":"GF_H-7 mm","corner":["-GF_Wall/2","-GF_W/2+GF_Wall/2",7],"operation":"join","targets":["GF Bin"],"name":"GF Divider"}}
]
```

It overlaps each side wall by GF_Wall/2, but adds only
`GF_Wall * (GF_W-2*GF_Wall) * (GF_H-7)` volume inside the cavity.
Use a separate divider-thickness parameter t if it differs from wall thickness.
For C equal compartments along X, let
`c = (Li - (C-1)*t)/C`; divider i has centre
`-Li/2 + i*(c+t) - t/2`, i = 1..C-1. Require integer C >= 1 and c > 0.
For C = 1 add no divider. Swap X/Y for rows. Unequal compartments use their
cumulative clear widths plus preceding divider thicknesses, not grid pitch.

Use explicit boxes with unique names or a pattern of the seed divider;
never issue a zero-count pattern. Keep dividers out of the feet/socket region.
Check connections, remaining clear sizes and crossing-divider intersections.
The simple volume delta above assumes its ends meet straight inner walls;
near rounded corners, calculate the actual intersection instead.

## 5. Object-shaped inserts

Confirm integral vs removable, object orientation, measured envelope and
per-side clearance. For an integral insert, use the solid bin envelope from
stage 1 without the cavity cut, plus the usual feet. For a removable insert,
use a separate component sized to the existing cavity with explicit removal
clearance; it does not get another set of Gridfinity feet inside the bin.

Build or import an exact closed B-rep object/envelope in its intended pose,
retain it as a reference, and cut only the insert. A mesh or photograph alone
is not an exact Boolean tool: obtain dimensions or rebuild a measured envelope.
For complex objects, confirm a removal direction; a geometrically accurate
closed cavity can still trap the object.

Example envelope: diameter 10, Z 9..21 in the solid 2 x 2 x 3 blank:

```json
[
 {"command":"solid.cylinder","params":{"diameter":10,"height":12,"base":[0,0,9],"operation":"new","name":"GF Object envelope","body_name":"GF Object"}},
 {"command":"solid.combine","params":{"target":"GF Bin","tools":["GF Object"],"operation":"cut","offset":0.3,"keep_tools":true,"name":"GF Object pocket"}}
]
```

`offset` is per-face/per-side clearance, not a diameter increase. Here the
pocket radius is 5.3, floor Z is 8.7, and it opens through the top at Z 21.
Generalize by using the measured object, not these example dimensions.
Check the grown cutter still leaves the required bottom thickness, peripheral
walls and webs between pockets. Add separately dimensioned finger access if
requested; do not alter the mating feet. If offset fails, diagnose the exact
faces or rebuild a simple explicit clearance envelope, never silently drop it.
Retained reference bodies must be excluded from printable exports.

## Acceptance checks and executed examples

- `inspect.measure {bodies:[part names]}`: one closed solid per printable part,
  correct local bbox and independently calculated volume (within 0.2%).
  Scope measurements because other parts may overlap at the origin while built.
- Inspect feature errors/warnings and sketch solve status. Treat a missed cut,
  changed floor, disconnected foot or unexpected body as a failure.
- `check_parameters`: try at least one larger footprint and the 1 x 1 boundary,
  plus another valid HU/wall value. Require no feature/parameter errors,
  expected bbox/volume, and `restored:true`; do not keep test values.
- For mating, place occurrences with aligned cell centres and the datum from
  geometry.md, then run `inspect.interference {bodies:[bin,plate]}`.
  Require count 0, unchecked empty, no budget exhaustion/truncation.
  Zero overlap does not prove correct seating or physical fit.
- View top and bottom (or a section) to count feet/sockets, check compartment
  openings and pocket access. Take an iso screenshot for the final shape.
- Save CAD to the agreed project folder (SKILL.md, Output location). Export e.g.
  `file.export {path:"<project>/gridfinity/bin-2x2x3/bin-2x2x3.3mf",
  bodies:["GF Bin"], quality:"fine"}`. Check warnings/skipped bodies and actual
  exported body scope; restore assembly/test placement or lay out parts at Z 0
  before printing. Hidden reference bodies are not a substitute for filtering.
- Verify slicer dimensions, feet, floor layers and pocket access before a
  production print. Report physical/slicer fit as unverified unless performed.

These plain examples were executed and compared with independent integrals:

| Case | Expected volume mm^3 | Local bbox size mm |
|---|---|---|
| Open bin 1 x 1 x 2 | 12021.128640 | 41.5 x 41.5 x 14 |
| Open bin 2 x 2 x 3 | 48558.402530 | 83.5 x 83.5 x 21 |
| Open bin 3 x 2 x 5 | 78440.405901 | 125.5 x 83.5 x 35 |
| Plate 1 x 1, backing 1 | 3129.666962 | 42 x 42 x 6 |
| Plate 3 x 2, backing 1.5 | 24475.170038 | 126 x 84 x 6.5 |
| 2 x 2 x 3 with centred divider | 49920.882530 | 83.5 x 83.5 x 21 |
| Solid 2 x 2 x 3 with example pocket | 139475.755164 | 83.5 x 83.5 x 21 |
| 2 x 3 x 8 with scoop only | 99108.458973 | 83.5 x 125.5 x 56 |
| 2 x 3 x 8 with scoop and label tab | 108017.989063 | 83.5 x 125.5 x 56 |
| 1 x 1 x 3 with scoop and label tab | 18005.996431 | 41.5 x 41.5 x 21 |

Rebuild tests covered the listed footprint/height/backing variants. A 1 x 1
bin at foot-bottom Z 1.25 above the 6 mm plate had no interference or unchecked
pairs; forcing it down to Z 0.9 produced 163.078669 mm^3 of interference.
The divider added 1362.48 mm^3. The object-pocket cut removed 1085.442253 mm^3
and preserved the 942.477796 mm^3 reference cylinder.
The scoop and tab rows measured within 2e-8 relative of the integrals; a
3 x 4 x 6 rebuild with both features also stayed one closed body with no errors.
Other object shapes, multiple dividers, removable inserts, tiled borders,
stacking lips, partial-width tabs and hardware holes need their own
measurements; these examples do not certify them.
