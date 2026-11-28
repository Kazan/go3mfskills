# Geometry contract

All dimensions are mm. XY is the footprint; +Z is up. Model printable parts
at local Z 0 and place their occurrences afterward. Keep the mating interface
fixed while changing compartment geometry or drawer borders.

## Sources and compatibility

The [Gridfinity community specification](https://gridfinity.xyz/specification/)
is explicitly a draft. The concrete reference here is Gridfinity Rebuilt at
commit `910e22d8607fd7f5f51ad5e5cbc5287a76810bfd`:

- [Bin/interface constants](https://github.com/kennetek/gridfinity-rebuilt-openscad/blob/910e22d8607fd7f5f51ad5e5cbc5287a76810bfd/src/core/standard.scad).
- [Baseplate interface](https://github.com/kennetek/gridfinity-rebuilt-openscad/blob/910e22d8607fd7f5f51ad5e5cbc5287a76810bfd/src/core/gridfinity-baseplate.scad).
- [Scoop](https://github.com/kennetek/gridfinity-rebuilt-openscad/blob/910e22d8607fd7f5f51ad5e5cbc5287a76810bfd/src/core/cutouts.scad) and [label tab](https://github.com/kennetek/gridfinity-rebuilt-openscad/blob/910e22d8607fd7f5f51ad5e5cbc5287a76810bfd/src/core/tab.scad) profiles.

Dimensions and derived geometry are used, not copied generator code.
The 1.2 mm walls, optional full-width scoop and tab, non-stacking top and solid baseplate backing
are this skill's choices, not universal Gridfinity requirements.
Physical fit still needs a printed coupon with the intended printer/material.

## Bin and cell placement

For integer NX, NY >= 1, let P = 42:

- Outer length L = NX * P - 0.5; width W = NY * P - 0.5.
- Outer corner radius R = 3.75. The 0.5 is a **total** reduction per axis,
  not 0.5 per side or a gap to subtract from every cell of a multi-cell bin.
- Cell centres: `x(i) = P * (i - (NX-1)/2)` and
  `y(j) = P * (j - (NY-1)/2)` for i = 0..NX-1, j = 0..NY-1.
- Every cell has its own foot. Never give a multi-cell bin one enlarged foot.
- Foot bottom Z = 0; foot top Z = 4.75.
- Bridge/floor top Z = 7; its thickness above the feet is 2.25.
- Wall top H = HU * 7; interior depth = H - 7, with HU >= 2.
- Inner length Li = L - 2 * wall, width Wi = W - 2 * wall,
  radius Ri = 3.75 - wall. Require 0 < wall < 3.75 and Li, Wi > 2 * Ri.

HU includes the base, excludes any separately specified stacking lip, and
does not mean usable cavity height. A 3 x 2 x 5 bin is 125.5 x 83.5 x 35
with 28 mm of plain interior depth under this contract.

### Male foot stations (one rounded square per cell)

| Z | Side length | Corner radius | Segment above |
|---|---|---|---|
| 0 | 35.6 | 0.8 | 0.8 high, 45-degree expansion |
| 0.8 | 37.2 | 1.6 | 1.8 high, straight |
| 2.6 | 37.2 | 1.6 | 2.15 high, 45-degree expansion |
| 4.75 | 41.5 | 3.75 | Bridge/floor |

Loft each bevel between two stations; extrude the straight band. Do not
loft all four stations at once: interpolation must not round the shoulders.
Changing the side without its corresponding radius changes corner fit.

## Female baseplate socket

Baseplate footprint is NX * 42 by NY * 42, **without** the bin's 0.5 reduction.
Round only the outside four corners to R 4; cell centres follow the same
formula as bins. Let B be the solid backing thickness, default 1, with B > 0.
Overall top T = B + 5. This solid-backed variant is not a 5 mm open frame.

| Z | Opening side | Corner radius | Segment above |
|---|---|---|---|
| B | 36.3 | 1.15 | 0.35 high, straight relief |
| B + 0.35 | 36.3 | 1.15 | 0.7 high, 45-degree expansion |
| B + 1.05 | 37.7 | 1.85 | 1.8 high, straight |
| B + 2.85 | 37.7 | 1.85 | 2.15 high, 45-degree expansion |
| B + 5 | 42 | 4 | Open top |

Keep the backing intact. The socket is **not** a Boolean copy of the male
foot: its lower bevel, relief and opening sizes differ.
Top openings touch adjacent cell boundaries; the tapered webs underneath
provide material. Do not add an arbitrary spacing gap between sockets.

For a nominal clearance check, align cell centres and place a bin's foot
bottom at `T - 4.75`. Its foot top then aligns with the plate top, with
0.25 mm per-side clearance along the upper bevel. This is a clearance datum,
not a claim that gravity seats it at that height. Use the same conservative
placement when budgeting drawer height: assembly top = T - 4.75 + H.

## Independent volume checks

Rounded rectangle area:

`A(w,d,r) = w*d - (4-pi)*r*r`.

For a bevel of height h with linearly varying dimensions/radius, the area is
quadratic. Its exact integral is:

`Vsegment = h * (Astart + 4*Amid + Aend) / 6`,

where midpoint dimensions and radius are the averages of the station values.
Straight segment volume is h * A.

- One foot volume Vf = **6864.573602 mm^3**.
- One full socket cutter volume Vs = **7371.925933 mm^3**, including relief.
- Open bin volume:
  `A(L,W,3.75)*(H-4.75) - A(Li,Wi,Ri)*(H-7) + NX*NY*Vf`.
- Solid insert blank: `A(L,W,3.75)*(H-4.75) + NX*NY*Vf`.
- Plate volume: `A(NX*42,NY*42,4)*(B+5) - NX*NY*Vs`.

These equations cover the plain recipes only. Recalculate volumes for
dividers, pockets, lips, borders or holes; never apply their baseline totals
to customized parts. Compare scoped measurements within 0.2% and investigate
any warning or unexpected change even when it falls inside that tolerance.
