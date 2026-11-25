import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

// Run with: node hardware-labels/generate.mjs
// Hardware types, sizes, lengths and icon paths live in hardware.json; it is validated on every run.
const outputDirectory = fileURLToPath(new URL('.', import.meta.url));
const labelWidth = 38;
const labelHeight = 12;
const gap = 2;
const gridX = 61;
const gridY = 30;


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


const SIZING = new Set(['thread', 'thread-length', 'diameter-length']);
const ENTRY_KEYS = ['id', 'name', 'note', 'icon', 'glyphs', 'sizing', 'sizes'];
const metricPattern = /^M\d+(\.\d+)?$/;
const diameterPattern = /^\d+(\.\d+)?$/;
const sizeNumber = key => Number(key.replace(/^M/, ''));

// Validates hardware.json and returns every problem found, so one run reports them all.
function validateHardware(data) {
  const errors = [];
  const fail = (where, message) => errors.push(`${where}: ${message}`);
  const isAscending = values => values.every((value, index) => index === 0 || value > values[index - 1]);
  if (!data || typeof data !== 'object' || Array.isArray(data)) return ['root: must be an object'];
  const extraRootKeys = Object.keys(data).filter(key => !['units', 'hardware'].includes(key));
  if (extraRootKeys.length) fail('root', `unknown keys ${extraRootKeys.join(', ')}`);
  if (data.units !== 'mm') fail('units', 'must be "mm"');
  if (!Array.isArray(data.hardware) || data.hardware.length === 0) return [...errors, 'hardware: must be a non-empty array'];

  const ids = new Set();
  const names = new Set();
  const metricSizes = new Set();
  data.hardware.forEach((entry, index) => {
    const where = `hardware[${index}]${typeof entry?.id === 'string' ? ` (${entry.id})` : ''}`;
    if (!entry || typeof entry !== 'object') return fail(where, 'must be an object');
    const missing = ENTRY_KEYS.filter(key => !(key in entry));
    const unknown = Object.keys(entry).filter(key => !ENTRY_KEYS.includes(key));
    if (missing.length) fail(where, `missing ${missing.join(', ')}`);
    if (unknown.length) fail(where, `unknown keys ${unknown.join(', ')}`);
    if (typeof entry.id !== 'string' || !/^[a-z0-9]+(_[a-z0-9]+)*$/.test(entry.id)) fail(where, 'id must be snake_case');
    else if (ids.has(entry.id)) fail(where, 'duplicate id');
    else ids.add(entry.id);
    for (const key of ['name', 'note']) {
      if (typeof entry[key] !== 'string' || !entry[key].trim()) fail(where, `${key} must be a non-empty string`);
    }
    if (names.has(entry.name)) fail(where, 'duplicate name');
    names.add(entry.name);
    if (entry.icon !== `icons/${entry.id}.svg`) fail(where, `icon must be "icons/${entry.id}.svg"`);
    if (!SIZING.has(entry.sizing)) fail(where, `sizing must be one of ${[...SIZING].join(', ')}`);
    const glyphCount = entry.sizing === 'thread' ? 1 : 2;
    if (!Array.isArray(entry.glyphs) || entry.glyphs.length !== glyphCount) {
      fail(where, `glyphs must list ${glyphCount} glyph${glyphCount > 1 ? 's (profile, head/drive)' : ''}`);
    } else {
      for (const glyph of entry.glyphs) if (!Object.hasOwn(icons, glyph)) fail(where, `unknown glyph "${glyph}"`);
    }

    if (entry.sizing === 'thread') {
      if (!Array.isArray(entry.sizes) || entry.sizes.length === 0) return fail(where, 'sizes must be a non-empty array of thread sizes');
      const validSizes = entry.sizes.filter(size => typeof size === 'string' && metricPattern.test(size));
      for (const size of entry.sizes) {
        if (!validSizes.includes(size)) fail(where, `${JSON.stringify(size)} is not a thread size like "M3"`);
      }
      validSizes.forEach(size => metricSizes.add(size));
      if (new Set(entry.sizes).size !== entry.sizes.length) fail(where, 'sizes has duplicates');
      else if (validSizes.length === entry.sizes.length && !isAscending(validSizes.map(sizeNumber))) fail(where, 'sizes must be in ascending order');
      return;
    }
    if (!entry.sizes || typeof entry.sizes !== 'object' || Array.isArray(entry.sizes) || !Object.keys(entry.sizes).length) {
      return fail(where, 'sizes must be a non-empty object of size -> lengths');
    }
    const keyPattern = entry.sizing === 'thread-length' ? metricPattern : diameterPattern;
    const keys = Object.keys(entry.sizes);
    for (const key of keys) {
      if (!keyPattern.test(key)) fail(where, `"${key}" must look like ${entry.sizing === 'thread-length' ? 'M3' : '3 (wood diameter, no M)'}`);
      else if (entry.sizing === 'thread-length') metricSizes.add(key);
      const lengths = entry.sizes[key];
      if (!Array.isArray(lengths) || lengths.length === 0) fail(`${where} ${key}`, 'must be a non-empty array of lengths');
      else if (!lengths.every(length => Number.isFinite(length) && length > 0)) fail(`${where} ${key}`, 'lengths must be positive numbers');
      else if (!isAscending(lengths)) fail(`${where} ${key}`, 'lengths must be strictly ascending with no duplicates');
    }
  });
  for (const entry of data.hardware) {
    if (entry?.sizing !== 'diameter-length' || !entry.sizes || typeof entry.sizes !== 'object') continue;
    for (const key of Object.keys(entry.sizes)) {
      if (diameterPattern.test(key) && !metricSizes.has(`M${key}`)) fail(`${entry.id} ${key}`, `no M${key} sheet exists to hold this wood diameter`);
    }
  }
  return errors;
}

const hardwareFile = new URL('hardware.json', import.meta.url);
let hardware;
try {
  hardware = JSON.parse(await readFile(hardwareFile, 'utf8'));
} catch (error) {
  console.error(`hardware.json could not be read: ${error.message}`);
  process.exit(1);
}
const problems = validateHardware(hardware);
if (problems.length) {
  console.error(`hardware.json is invalid:\n  - ${problems.join('\n  - ')}`);
  process.exit(1);
}

function sheetRows(thread) {
  return hardware.hardware.flatMap(entry => {
    if (entry.sizing === 'thread') return entry.sizes.includes(thread) ? [{ entry, designation: thread, lengths: [null] }] : [];
    const designation = entry.sizing === 'diameter-length' ? thread.slice(1) : thread;
    const lengths = entry.sizes[designation];
    return lengths ? [{ entry, designation, lengths }] : [];
  });
}

const threads = [...new Set(hardware.hardware.flatMap(entry =>
  entry.sizing === 'thread' ? entry.sizes : entry.sizing === 'thread-length' ? Object.keys(entry.sizes) : [],
))].sort((a, b) => sizeNumber(a) - sizeNumber(b));

function escapeXML(value) {
  return String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
}

function makeSheet(thread) {
  const sheet = sheetRows(thread);
  const size = {
    thread,
    wood: sheet.some(({ entry }) => entry.sizing === 'diameter-length'),
    carriage: sheet.some(({ entry }) => entry.glyphs[0] === 'carriage'),
  };
  const columns = Math.max(...sheet.map(({ lengths }) => lengths.length));
  const width = gridX + columns * (labelWidth + gap) - gap + 4;
  const height = gridY + sheet.length * (labelHeight + gap) - gap + 16;
  let labelCount = 0;
  const content = sheet.map(({ entry, designation, lengths }, rowIndex) => {
    const y = gridY + rowIndex * (labelHeight + gap);
    const [profile, drive] = entry.glyphs;
    const labels = lengths.map((length, column) => {
      const x = gridX + column * (labelWidth + gap);
      const text = length === null ? designation : `${designation} x ${length}`;
      const iconMarkup = drive
        ? profile === 'carriage'
          ? `<use href="#icon-${profile}" x="1" y="1.5" width="8.5" height="9"/>
      <use href="#icon-${drive}" x="10" y="3.25" width="5.5" height="5.5"/>`
          : `<use href="#icon-${profile}" x="1.5" y="2.5" width="7" height="7"/>
      <use href="#icon-${drive}" x="9" y="3" width="6" height="6"/>`
        : `<use href="#icon-${profile}" x="2" y="1.5" width="9" height="9"/>`;
      labelCount += 1;
      return `    <g class="label" data-hardware="${entry.id}" ${entry.sizing === 'diameter-length' ? `data-diameter="${designation}"` : `data-thread="${designation}"`}${length === null ? '' : ` data-length="${length}"`} transform="translate(${x} ${y})">
      <title>${escapeXML(`${entry.name}: ${text}${length === null ? '' : ' mm'}`)}</title>
      <rect class="cut-border" width="${labelWidth}" height="${labelHeight}"/>
      ${iconMarkup}
      <text class="label-text" x="${drive ? 16.5 : 13}" y="6.25">${escapeXML(text)}</text>
    </g>`;
    }).join('\n');
    return `  <g class="hardware-row" data-hardware="${entry.id}">
    <text class="row-name" x="4" y="${y + 4.6}">${escapeXML(entry.name)}</text>
    <text class="row-note" x="4" y="${y + 9}">${escapeXML(entry.note)}</text>
${labels}
  </g>`;
  }).join('\n');

  return { labelCount, rowCount: sheet.length, svg: `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}mm" height="${height}mm" viewBox="0 0 ${width} ${height}" role="img" aria-labelledby="sheet-title sheet-description">
  <title id="sheet-title">${size.thread} hardware${size.wood ? ` and ${size.thread.slice(1)} mm wood screw` : ''}${size.carriage ? ' and carriage bolt' : ''} organizer labels</title>
  <desc id="sheet-description">${sheet.length} named hardware rows. Each removable label is 38 by 12 mm with 2 mm gaps. Screws and bolts pair a profile with a head/drive view; nuts and washers use one icon. Labels contain icons and editable sizing text only. Black on white. Suggested lengths in millimeters, not a certified availability catalog. Icons identify types and are not dimensionally scaled. M denotes machine thread; wood screws use diameter x length without M. Carriage-bolt length is measured below the head. Nuts and washers use nominal thread size.</desc>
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

function makeIcon(entry) {
  const [profile, drive] = entry.glyphs;
  const width = drive ? 58 : 28;
  const body = drive
    ? `  <g>${icons[profile]}</g>
  <g transform="translate(29 2) scale(${24 / 28})">${icons[drive]}</g>`
    : `  <g>${icons[profile]}</g>`;
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="28" viewBox="0 0 ${width} 28" role="img">
  <title>${escapeXML(entry.name)}</title>
${body}
</svg>
`;
}

await mkdir(outputDirectory, { recursive: true });
await mkdir(new URL('icons/', import.meta.url), { recursive: true });
for (const entry of hardware.hardware) {
  await writeFile(new URL(entry.icon, import.meta.url), makeIcon(entry));
}
console.log(`icons/: ${hardware.hardware.length} icon files`);
for (const thread of threads) {
  const { svg, labelCount, rowCount } = makeSheet(thread);
  const filename = `hardware-labels-${thread.toLowerCase().replace('.', '-')}.svg`;
  await writeFile(new URL(filename, import.meta.url), svg);
  console.log(`${filename}: ${rowCount} hardware rows, ${labelCount} labels`);
}
