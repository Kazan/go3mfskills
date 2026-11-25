import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

// Run with: node hardware-labels/generate.mjs
const outputDirectory = fileURLToPath(new URL('.', import.meta.url));
const labelWidth = 38;
const labelHeight = 12;
const gap = 2;
const gridX = 61;
const gridY = 30;

const sizes = [
  { thread: 'M2.5', lengths: [3, 4, 5, 6, 8, 10, 12, 16, 20], wood: [10, 12, 16, 20, 25, 30] },
  { thread: 'M3', lengths: [4, 5, 6, 8, 10, 12, 16, 20, 25, 30], wood: [12, 16, 20, 25, 30, 35, 40] },
  { thread: 'M4', lengths: [6, 8, 10, 12, 16, 20, 25, 30, 35, 40], wood: [16, 20, 25, 30, 35, 40, 45, 50, 60] },
  { thread: 'M5', lengths: [8, 10, 12, 16, 20, 25, 30, 35, 40, 45, 50], wood: [20, 25, 30, 35, 40, 45, 50, 60, 70, 80], carriage: [12, 16, 20, 25, 30, 35, 40, 50] },
  { thread: 'M6', lengths: [10, 12, 16, 20, 25, 30, 35, 40, 45, 50, 60], wood: [25, 30, 35, 40, 45, 50, 60, 70, 80, 90, 100, 120], carriage: [16, 20, 25, 30, 35, 40, 50, 60] },
  { thread: 'M7', lengths: [10, 12, 16, 20, 25, 30, 35, 40, 45, 50, 60], carriage: [16, 20, 25, 30, 35, 40, 50, 60] },
  { thread: 'M8', lengths: [12, 16, 20, 25, 30, 35, 40, 45, 50, 60, 70, 80], wood: [40, 50, 60, 70, 80, 90, 100, 120, 140, 160], carriage: [20, 25, 30, 35, 40, 50, 60, 70, 80] },
  { thread: 'M9', lengths: [12, 16, 20, 25, 30, 35, 40, 45, 50, 60, 70, 80], carriage: [20, 25, 30, 35, 40, 50, 60, 70, 80] },
  { thread: 'M10', lengths: [16, 20, 25, 30, 35, 40, 45, 50, 60, 70, 80, 90, 100], carriage: [25, 30, 35, 40, 50, 60, 70, 80, 90, 100] },
];

const shank = '<path d="M10 10H18V25L16 27H12L10 25Z"/><path d="M10 15L18 13M10 19L18 17M10 23L18 21" fill="none" stroke="white" stroke-width="1.6"/>';
const hexagon = '<path d="M7 3H21L27 14L21 25H7L1 14Z"/>';
const hole = '<circle cx="14" cy="14" r="5.5" fill="white"/>';
const countersunkHead = '<path d="M1 2H27L18 11H10Z"/>';
const icons = {
  socket: `${shank}<rect x="5" y="1" width="18" height="10" rx="1.5"/>`,
  button: `${shank}<path d="M3 9Q4 1 14 1Q24 1 25 9V11H3Z"/>`,
  wideHead: `${shank}<path d="M3 5.5L1 7V8.5C1 10.16 6.82 11.5 14 11.5S27 10.16 27 8.5V7L25 5.5Z"/><ellipse cx="14" cy="5.5" rx="11" ry="3"/><path d="M4 6.8C6 7.9 9.7 8.4 14 8.4S22 7.9 24 6.8L25 7.8C23 9.2 18.9 9.9 14 9.9S5 9.2 3 7.8Z" fill="white"/>`,
  countersunk: `${shank}${countersunkHead}`,
  woodCountersunk: `<path d="M10 10H18V18L14 28L10 18Z"/><path d="M10 15L18 12M10 20L18 17" fill="none" stroke="white" stroke-width="1.6"/>${countersunkHead}`,
  carriage: '<path d="M10 12H18V25L16 27H12L10 25Z"/><path d="M10 16.5L18 14.5M10 20.5L18 18.5M10 24.5L18 22.5" fill="none" stroke="white" stroke-width="1.6"/><path d="M8 8H20V13H8Z"/><path d="M2 8V6Q2 1 14 1Q26 1 26 6V8Z"/>',
  bolt: `${shank}<path d="M6 1H22L25 5L22 10H6L3 5Z"/><path d="M6 1L9 5V10M22 1L19 5V10" fill="none" stroke="white" stroke-width="1.6"/>`,
  pan: `${shank}<path d="M4 10V5Q14 -3 24 5V10Z"/>`,
  hexDrive: '<circle cx="14" cy="14" r="13"/><path d="M14 6L21 10V18L14 22L7 18V10Z" fill="white"/>',
  phDrive: '<circle cx="14" cy="14" r="13"/><path d="M12 5H16L17 11L23 12V16L17 17L16 23H12L11 17L5 16V12L11 11Z" fill="white"/>',
  pzDrive: '<circle cx="14" cy="14" r="13"/><path d="M12 5H16V12H23V16H16V23H12V16H5V12H12Z" fill="white"/><path d="M7 7L10 10M18 18L21 21M18 10L21 7M7 21L10 18" stroke="white" stroke-width="1.8"/>',
  externalHex: hexagon,
  carriageHead: '<circle cx="14" cy="14" r="12"/><circle cx="14" cy="14" r="8.5" fill="none" stroke="white" stroke-width="1.8"/>',
  nut: `${hexagon}${hole}`,
  nyloc: `${hexagon}<circle cx="14" cy="14" r="8.3" fill="none" stroke="white" stroke-width="1.8"/>${hole}`,
  acorn: '<path d="M2 7L6 3H15L19 7V21L15 25H6L2 21Z"/><path d="M15 5Q26 6 27 14Q26 22 15 23Z"/><ellipse cx="6" cy="14" rx="2.5" ry="4" fill="white"/><path d="M9.5 11.5L14 12.2M9.5 16.5L14 15.8" fill="none" stroke="white" stroke-width="1.6"/>',
  wing: '<path d="M9 12L3 3Q0 1 1 7L4 19H24L27 7Q28 1 25 3L19 12Z"/><rect x="8" y="10" width="12" height="15" rx="2"/><ellipse cx="14" cy="15.5" rx="3.5" ry="2" fill="white"/>',
  washer: '<circle cx="14" cy="14" r="12"/><circle cx="14" cy="14" r="6" fill="white"/>',
  split: '<path d="M17.9 5.9A9 9 0 1 0 22.1 10.1" fill="none" stroke="black" stroke-width="6" stroke-linecap="butt"/>',
  serrated: '<path d="M14 0L17 4L21 2L22 7L27 7L25 12L28 15L24 18L25 23L20 23L18 28L14 25L10 28L8 23L3 23L4 18L0 15L3 12L1 7L6 7L7 2L11 4Z"/><circle cx="14" cy="14" r="6" fill="white"/>',
};

// Edit this list to remove hardware families or adjust the explanatory row notes.
const rows = [
  { icon: 'socket', drive: 'hexDrive', name: 'Socket-head cap screw', file: 'socket_head_cap_screw', note: 'Hex socket; length below head', kind: 'lengths' },
  { icon: 'button', drive: 'hexDrive', name: 'Button-head screw', file: 'button_head_screw', note: 'Hex socket; length below head', kind: 'lengths' },
  { icon: 'wideHead', drive: 'hexDrive', name: 'Low-profile wide-head screw', file: 'low_profile_wide_head_screw', note: 'Hex socket; thin head; length below head', kind: 'lengths' },
  { icon: 'countersunk', drive: 'hexDrive', name: 'Countersunk screw', file: 'countersunk_screw', note: 'Hex socket; length includes head', kind: 'lengths' },
  { id: 'woodPH', icon: 'woodCountersunk', drive: 'phDrive', name: 'Wood screw: PH countersunk', file: 'wood_screw_ph_countersunk', note: 'Phillips; pointed tip; length includes head', kind: 'wood' },
  { id: 'woodPZ', icon: 'woodCountersunk', drive: 'pzDrive', name: 'Wood screw: PZ countersunk', file: 'wood_screw_pz_countersunk', note: 'Pozidriv; pointed tip; length includes head', kind: 'wood' },
  { icon: 'bolt', drive: 'externalHex', name: 'Hex-head bolt', file: 'hex_head_bolt', note: 'External hex; length below head', kind: 'bolts' },
  { id: 'carriage', icon: 'carriage', drive: 'carriageHead', name: 'Carriage / coach bolt', file: 'carriage_bolt', note: 'Round head; square neck; length below head', kind: 'carriage' },
  { icon: 'pan', drive: 'phDrive', name: 'Pan-head screw', file: 'pan_head_screw', note: 'Phillips; length below head', kind: 'lengths' },
  { icon: 'nut', name: 'Hex nut', file: 'hex_nut', note: 'Standard hexagonal nut', kind: 'thread' },
  { icon: 'nyloc', name: 'Nyloc nut', file: 'nyloc_nut', note: 'Nylon-insert locking nut', kind: 'thread' },
  { icon: 'acorn', name: 'Acorn / cap nut', file: 'acorn_nut', note: 'Domed closed end; covers bolt tip', kind: 'thread' },
  { icon: 'wing', name: 'Wing nut', file: 'wing_nut', note: 'Hand-tightened winged nut', kind: 'thread' },
  { icon: 'washer', name: 'Flat washer', file: 'flat_washer', note: 'Thread fit; not outside diameter', kind: 'thread' },
  { icon: 'split', name: 'Split lock washer', file: 'split_lock_washer', note: 'Split-ring / spring washer', kind: 'thread' },
  { icon: 'serrated', name: 'Serrated lock washer', file: 'serrated_lock_washer', note: 'External-tooth / star washer', kind: 'thread' },
];

function escapeXML(value) {
  return String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
}

function makeSheet(size) {
  const sheetRows = rows.filter(row => (row.kind !== 'wood' || size.wood) && (row.kind !== 'carriage' || size.carriage));
  const columns = Math.max(size.lengths.length, size.wood?.length ?? 0, size.carriage?.length ?? 0);
  const width = gridX + columns * (labelWidth + gap) - gap + 4;
  const height = gridY + sheetRows.length * (labelHeight + gap) - gap + 16;
  let labelCount = 0;
  const content = sheetRows.map((row, rowIndex) => {
    const y = gridY + rowIndex * (labelHeight + gap);
    const lengths = row.kind === 'thread' ? [null]
      : row.kind === 'bolts'
        ? size.lengths.filter(length => length >= Math.max(6, 2 * Number(size.thread.slice(1))))
        : size[row.kind];
    const designation = row.kind === 'wood' ? size.thread.slice(1) : size.thread;
    assert.ok(icons[row.icon]);
    assert.ok(!row.drive || icons[row.drive]);
    assert.ok(Array.isArray(lengths) && lengths.length > 0);
    assert.ok(lengths.length <= columns);
    const labels = lengths.map((length, column) => {
      const x = gridX + column * (labelWidth + gap);
      const text = length === null ? designation : `${designation} x ${length}`;
      const iconMarkup = row.drive
        ? row.id === 'carriage'
          ? `<use href="#icon-${row.icon}" x="1" y="1.5" width="8.5" height="9"/>
      <use href="#icon-${row.drive}" x="10" y="3.25" width="5.5" height="5.5"/>`
          : `<use href="#icon-${row.icon}" x="1.5" y="2.5" width="7" height="7"/>
      <use href="#icon-${row.drive}" x="9" y="3" width="6" height="6"/>`
        : `<use href="#icon-${row.icon}" x="2" y="1.5" width="9" height="9"/>`;
      labelCount += 1;
      return `    <g class="label" data-hardware="${row.id ?? row.icon}" ${row.kind === 'wood' ? `data-diameter="${designation}"` : `data-thread="${designation}"`}${length === null ? '' : ` data-length="${length}"`} transform="translate(${x} ${y})">
      <title>${escapeXML(`${row.name}: ${text}${length === null ? '' : ' mm'}`)}</title>
      <rect class="cut-border" width="${labelWidth}" height="${labelHeight}"/>
      ${iconMarkup}
      <text class="label-text" x="${row.drive ? 16.5 : 13}" y="6.25">${escapeXML(text)}</text>
    </g>`;
    }).join('\n');
    return `  <g class="hardware-row" data-hardware="${row.id ?? row.icon}">
    <text class="row-name" x="4" y="${y + 4.6}">${escapeXML(row.name)}</text>
    <text class="row-note" x="4" y="${y + 9}">${escapeXML(row.note)}</text>
${labels}
  </g>`;
  }).join('\n');

  return { labelCount, rowCount: sheetRows.length, svg: `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}mm" height="${height}mm" viewBox="0 0 ${width} ${height}" role="img" aria-labelledby="sheet-title sheet-description">
  <title id="sheet-title">${size.thread} hardware${size.wood ? ` and ${size.thread.slice(1)} mm wood screw` : ''}${size.carriage ? ' and carriage bolt' : ''} organizer labels</title>
  <desc id="sheet-description">${sheetRows.length} named hardware rows. Each removable label is 38 by 12 mm with 2 mm gaps. Screws and bolts pair a profile with a head/drive view; nuts and washers use one icon. Labels contain icons and editable sizing text only. Black on white. Suggested lengths in millimeters, not a certified availability catalog. Icons identify types and are not dimensionally scaled. M denotes machine thread; wood screws use diameter x length without M. Carriage-bolt length is measured below the head. Nuts and washers use nominal thread size.</desc>
  <defs>
    <style>
      text { font-family: Arial, Helvetica, sans-serif; fill: #000; }
      .heading { font-size: 6px; font-weight: 700; }
      .subtitle { font-size: 3px; }
      .row-name { font-size: 3.25px; font-weight: 700; }
      .row-note { font-size: 2.55px; }
      .label-text { font-size: 3.8px; font-weight: 700; dominant-baseline: middle; }
      .cut-border { fill: #fff; stroke: #000; stroke-width: 0.15; }
      .footer { font-size: 2.7px; }
    </style>
${Object.entries(icons).map(([name, geometry]) => `    <symbol id="icon-${name}" viewBox="0 0 28 28">${geometry}</symbol>`).join('\n')}
  </defs>
  <rect width="${width}" height="${height}" fill="#fff"/>
  <text class="heading" x="4" y="10">${size.thread} HARDWARE${size.wood ? ` + ${size.thread.slice(1)} mm WOOD SCREWS` : ''}${size.carriage ? ' + CARRIAGE BOLTS' : ''}${!size.wood && !size.carriage ? ' LABELS' : ''}</text>
  <text class="subtitle" x="4" y="17">38 x 12 mm labels | 2 mm gaps | Lengths in mm | Print at 100% / actual size; do not fit to page</text>
  <text class="subtitle" x="4" y="23">Hardware type / description</text>
  <text class="subtitle" x="${gridX}" y="23">Cut individual labels below. Row names are a reference key, outside the labels.</text>
${content}
  <text class="footer" x="4" y="${height - (size.wood ? 11 : 8)}">Suggested organizer sizes only; availability varies by hardware type. Verify your inventory. Icons are not to scale.</text>
${size.wood ? `  <text class="footer" x="4" y="${height - 7}">M = machine thread. Wood labels: diameter x length, no M. PH = Phillips; PZ = Pozidriv. Drive type alone does not define the thread.</text>` : ''}
  <text class="footer" x="4" y="${height - 3}">x = length in mm. Washers: nominal thread fit.</text>
</svg>
` };
}

function makeIcon(row) {
  const width = row.drive ? 58 : 28;
  const body = row.drive
    ? `  <g>${icons[row.icon]}</g>
  <g transform="translate(29 2) scale(${24 / 28})">${icons[row.drive]}</g>`
    : `  <g>${icons[row.icon]}</g>`;
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="28" viewBox="0 0 ${width} 28" role="img">
  <title>${escapeXML(row.name)}</title>
${body}
</svg>
`;
}

await mkdir(outputDirectory, { recursive: true });
const iconDirectory = new URL('icons/', import.meta.url);
await mkdir(iconDirectory, { recursive: true });
assert.equal(new Set(rows.map(row => row.file)).size, rows.length);
for (const row of rows) {
  assert.match(row.file, /^[a-z0-9]+(_[a-z0-9]+)*$/);
  await writeFile(new URL(`${row.file}.svg`, iconDirectory), makeIcon(row));
}
console.log(`icons/: ${rows.length} icon files`);
for (const size of sizes) {
  const { svg, labelCount, rowCount } = makeSheet(size);
  const filename = `hardware-labels-${size.thread.toLowerCase().replace('.', '-')}.svg`;
  await writeFile(new URL(filename, import.meta.url), svg);
  console.log(`${filename}: ${rowCount} hardware rows, ${labelCount} labels`);
}
