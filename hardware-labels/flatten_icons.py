"""Flatten icons/*.svg into a single solid black path each.

White shapes and white strokes are subtracted as real holes, so the output is
one closed single-colour outline suitable for extruding or embossing.

Usage: .venv/bin/python flatten_icons.py   (requires: pip install picosvg skia-pathops)
"""

from pathlib import Path
from xml.sax.saxutils import escape

import pathops
from picosvg.svg import SVG
from picosvg.svg_pathops import skia_path, svg_commands

ICON_DIR = Path(__file__).parent / "icons"
# Icons are drawn on a 28-unit-tall grid; export it at this physical height
# (fits a 12 mm label plate with 1 mm margins). Width follows the shape.
ICON_HEIGHT_MM = 10.0
WHITE = {"white", "#fff", "#ffffff"}


def flatten(source: Path) -> str:
    svg = SVG.parse(str(source))
    title = svg.svg_root.findtext("{http://www.w3.org/2000/svg}title") or source.stem
    view_box = svg.view_box()
    solid = pathops.Path()
    for shape in svg.topicosvg().shapes():
        path = shape.as_path().arcs_to_cubics()
        outline = skia_path(path.as_cmd_seq(), shape.fill_rule)
        op = pathops.PathOp.DIFFERENCE if shape.fill.lower() in WHITE else pathops.PathOp.UNION
        solid = pathops.op(solid, outline, op, fix_winding=True)
    solid.simplify(fix_winding=True)
    d = " ".join(f"{cmd}{','.join(f'{v:g}' for v in args)}" for cmd, args in svg_commands(solid))
    x_min, _, x_max, _ = solid.bounds
    x_min, x_max = round(x_min, 3), round(x_max, 3)
    width, height = x_max - x_min, view_box.h
    mm = ICON_HEIGHT_MM / height
    return f"""<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="{width * mm:.3f}mm" height="{ICON_HEIGHT_MM:g}mm" viewBox="{x_min:g} {view_box.y:g} {width:g} {height:g}">
  <title>{escape(title)}</title>
  <path fill="#000" fill-rule="nonzero" d="{d}"/>
</svg>
"""


def main() -> None:
    files = sorted(ICON_DIR.glob("*.svg"))
    for file in files:
        file.write_text(flatten(file))
    print(f"flattened {len(files)} icons to single solid paths")


if __name__ == "__main__":
    main()
