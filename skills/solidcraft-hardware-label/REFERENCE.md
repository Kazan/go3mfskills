# Build recipe (verified)

Placeholders: `NN` label number (`02`), `COMP` component name
(`Label NN - <Type> <thread> <lengths with - for />`, e.g.
`Label 02 - Nyloc nut M4`, `Label 01 - Hex-head bolt M6 85-65`), `SVG` the
`svg` string from `get_icon`, `TEXT` the label text. Run each stage as one
`solidcraft-batch` with `verbose: false`. New labels are built at the origin,
where Label 01 already sits, so always pass `body` to fillets and filter
measurements by body name, not by `within`.

## Stage 1: parameters, component, filleted blank

Add only the parameters missing from `inspect_design` `params`:

```json
[
 {"command":"parameters.add","params":{"name":"LabelWidth","expression":"42 mm","unit":"mm"}},
 {"command":"parameters.add","params":{"name":"LabelHeight","expression":"14 mm","unit":"mm"}},
 {"command":"parameters.add","params":{"name":"LabelThickness","expression":"0.92 mm","unit":"mm"}},
 {"command":"parameters.add","params":{"name":"BorderFillet","expression":"0.4 mm","unit":"mm"}},
 {"command":"parameters.add","params":{"name":"InlayDepth","expression":"0.6 mm","unit":"mm"}},
 {"command":"component.create","params":{"name":"COMP","activate":true,"grounded":false}},
 {"command":"solid.box","params":{"length":"LabelWidth","width":"LabelHeight","height":"LabelThickness",
   "corner":["-LabelWidth / 2","-LabelHeight / 2",0],"operation":"new",
   "name":"Label NN blank","body_name":"Label NN - Base"}},
 {"command":"solid.fillet","params":{"body":"Label NN - Base","radius":"BorderFillet","edges":[
   [0,-7,0],[0,7,0],[0,-7,0.92],[0,7,0.92],[-21,0,0],[21,0,0],[-21,0,0.92],[21,0,0.92],
   [-21,-7,0.46],[21,-7,0.46],[-21,7,0.46],[21,7,0.46]]}}
]
```

Filleted blank volume: **533.228 mm³** at the default dimensions.

For an approved update of existing labels, change the shared `LabelThickness`
parameter to `0.92 mm`; retain `InlayDepth = 0.6 mm`. The sketch offsets,
extrusions, fillets and pockets follow these parameters. Verify every label
and update its metadata before saving; do not silently mix thicknesses.

## Stage 2: icon inlay

Fit the icon inside 12.5 x 8 mm: if `width_mm / height_mm >= 1.5625` pass
`"width": 12.5`, else `"height": 8`. More than one icon: split the zone
evenly along X and centre each in its share.

```json
[
 {"command":"sketch.create","params":{"plane":"XY","offset":"LabelThickness - InlayDepth","name":"Label NN icon profiles"}},
 {"command":"sketch.insert_svg","params":{"text":"SVG","align":"center","at":[-11.75,0],"height":8,"fixed":true}},
 {"command":"sketch.finish","params":{}},
 {"command":"solid.extrude","params":{"sketch":"Label NN icon profiles","distance":"InlayDepth",
   "operation":"new","name":"Label NN flush icon","body_name":"Label NN - Icon inlay"}}
]
```

Nested loops (nut rings) resolve automatically into ring bodies.

## Stage 3: text inlay, then fit check

```json
[
 {"command":"sketch.create","params":{"plane":"XY","offset":"LabelThickness - InlayDepth","name":"Label NN text profiles"}},
 {"command":"sketch.text","params":{"text":"TEXT","at":[-4.5,0],"height":3.5,"font":"Arial","bold":true,
   "align":"left","vertical_align":"middle"}},
 {"command":"sketch.finish","params":{}},
 {"command":"solid.extrude","params":{"sketch":"Label NN text profiles","distance":"InlayDepth",
   "operation":"new","name":"Label NN flush text","body_name":"Label NN - Text inlay"}}
]
```

The built-in font has no bold face; use `Arial`. Then `measure {summary: true}`
and take the largest `bbox.max[0]` of the `Label NN - Text inlay*` bodies.
If it is above 19, the new height is `3.5 * 23.5 / (maxX + 4.5)` (text scales
about its anchor at X -4.5). If that is 2.5 or more, apply it (the extrude
follows; the sketch's only text link is `j1`); otherwise ask the user to
shorten the text. Example: `M10 100/90/80/70` reaches X 34.7 → 2.1 mm → ask.

```json
[
 {"command":"sketch.edit","params":{"sketch":"Label NN text profiles"}},
 {"command":"sketch.edit_text","params":{"link":"j1","height":3.0}},
 {"command":"sketch.finish","params":{}}
]
```

## Stage 4: pockets, colours, placement

`tools` = every `created_bodies` name from stages 2 and 3. `X`, `Y` from the
grid slot.

```json
[
 {"command":"solid.combine","params":{"target":"Label NN - Base","tools":["..."],"operation":"cut","keep_tools":true}},
 {"command":"appearance.assign","params":{"components":["COMP"],"color":"#202020"}},
 {"command":"appearance.assign","params":{"bodies":["Label NN - Base"],"color":"#f3f0e7"}},
 {"command":"component.metadata.set","params":{"component":"COMP","values":{"description":"<what, sizes, slot>"}}},
 {"command":"component.activate","params":{"component":0}},
 {"command":"occurrence.move","params":{"occurrence":"COMP:1","to_matrix":[1,0,0,X, 0,1,0,Y, 0,0,1,0]}},
 {"command":"occurrence.ground","params":{"occurrence":"COMP:1","grounded":true}}
]
```

In `component.list`, an occurrence's translation is the **last row** of
`transform` (`[X, Y, 0, 1]`). Use it to find which slots are taken.

## Checks (all must hold)

- The new label's bodies span X `X-21 .. X+21`, Y `Y-7 .. Y+7`, Z `0 .. 0.92`.
- The new label's bodies sum to **533.228 mm³** (±0.2 %). More means the text
  or icon spills past the blank; less means an inlay is missing.
- Every inlay body has Z `0.32 .. 0.92` (flush).
- `inspect_design {timeline: "summary"}` reports no feature errors.
- A top screenshot shows the icon left and the text right, both inside the
  border, not touching the 0.4 mm fillet.
- With the default print profile, Bambu Studio's sliced preview must show
  seven layers with final Z **0.92 mm**, never 1 mm or higher. Check the
  actual first-layer and subsequent-layer heights; do not assume a slicer
  always rounds a model's thickness down. If slicing was not performed,
  report CAD verification separately from the expected sliced height.
