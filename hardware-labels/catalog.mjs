// Validation for hardware.json, shared by generate.mjs and the MCP server in mcp-impl/.
// Importing this module has no side effects.

export const SIZING = new Set(['thread', 'thread-length', 'diameter-length']);
export const CATEGORIES = new Set(['screw', 'bolt', 'insert', 'nut', 'washer']);
// Controlled vocabularies, so search filters stay consistent across entries.
export const HEADS = new Set(['socket', 'button', 'low_profile', 'countersunk', 'pan', 'hex', 'round', 'flanged']);
export const DRIVES = new Set(['hex_socket', 'phillips', 'pozidriv', 'external_hex', 'none']);

const REQUIRED_KEYS = ['id', 'name', 'note', 'icon', 'glyphs', 'sizing', 'sizes', 'category'];
const OPTIONAL_KEYS = ['head', 'drive', 'aliases'];
const ENTRY_KEYS = [...REQUIRED_KEYS, ...OPTIONAL_KEYS];
export const metricPattern = /^M\d+(\.\d+)?$/;
export const diameterPattern = /^\d+(\.\d+)?$/;

/** @param {string} key */
export const sizeNumber = key => Number(key.replace(/^M/, ''));

/**
 * Validates hardware.json and returns every problem found, so one run reports them all.
 * Glyph names are only checked when `options.glyphs` is given.
 * @param {unknown} data
 * @param {{ glyphs?: Iterable<string> }} [options]
 * @returns {string[]}
 */
export function validateHardware(data, options = {}) {
  /** @type {string[]} */
  const errors = [];
  /** @type {(where: string, message: string) => void} */
  const fail = (where, message) => { errors.push(`${where}: ${message}`); };
  /** @param {number[]} values */
  const isAscending = values => values.every((value, index) => index === 0 || value > values[index - 1]);
  const glyphNames = options.glyphs ? new Set(options.glyphs) : null;
  if (!data || typeof data !== 'object' || Array.isArray(data)) return ['root: must be an object'];
  /** @type {any} */
  const root = data;
  const extraRootKeys = Object.keys(root).filter(key => !['units', 'hardware'].includes(key));
  if (extraRootKeys.length) fail('root', `unknown keys ${extraRootKeys.join(', ')}`);
  if (root.units !== 'mm') fail('units', 'must be "mm"');
  if (!Array.isArray(root.hardware) || root.hardware.length === 0) return [...errors, 'hardware: must be a non-empty array'];

  const ids = new Set();
  const names = new Set();
  const metricSizes = new Set();
  /** @type {any[]} */
  const hardware = root.hardware;
  hardware.forEach((entry, index) => {
    const where = `hardware[${index}]${typeof entry?.id === 'string' ? ` (${entry.id})` : ''}`;
    if (!entry || typeof entry !== 'object') return fail(where, 'must be an object');
    const missing = REQUIRED_KEYS.filter(key => !(key in entry));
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
    } else if (glyphNames) {
      for (const glyph of entry.glyphs) if (!glyphNames.has(glyph)) fail(where, `unknown glyph "${glyph}"`);
    }
    validateSearchFields(entry, where, fail);

    if (entry.sizing === 'thread') {
      if (!Array.isArray(entry.sizes) || entry.sizes.length === 0) return fail(where, 'sizes must be a non-empty array of thread sizes');
      /** @type {unknown[]} */
      const sizes = entry.sizes;
      const validSizes = /** @type {string[]} */ (sizes.filter(size => typeof size === 'string' && metricPattern.test(size)));
      for (const size of sizes) {
        if (!validSizes.includes(/** @type {string} */ (size))) fail(where, `${JSON.stringify(size)} is not a thread size like "M3"`);
      }
      validSizes.forEach(size => metricSizes.add(size));
      if (new Set(sizes).size !== sizes.length) fail(where, 'sizes has duplicates');
      else if (validSizes.length === sizes.length && !isAscending(validSizes.map(sizeNumber))) fail(where, 'sizes must be in ascending order');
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
  for (const entry of hardware) {
    if (entry?.sizing !== 'diameter-length' || !entry.sizes || typeof entry.sizes !== 'object') continue;
    for (const key of Object.keys(entry.sizes)) {
      if (diameterPattern.test(key) && !metricSizes.has(`M${key}`)) fail(`${entry.id} ${key}`, `no M${key} sheet exists to hold this wood diameter`);
    }
  }
  return errors;
}

/**
 * Checks category, head, drive and aliases: the fields used for searching.
 * @param {any} entry
 * @param {string} where
 * @param {(where: string, message: string) => void} fail
 */
function validateSearchFields(entry, where, fail) {
  if (!CATEGORIES.has(entry.category)) {
    if ('category' in entry) fail(where, `category must be one of ${[...CATEGORIES].join(', ')}`);
  } else if (entry.category === 'nut' || entry.category === 'washer') {
    if (entry.sizing !== 'thread') fail(where, `a ${entry.category} must use sizing "thread"`);
    for (const key of ['head', 'drive']) if (key in entry) fail(where, `a ${entry.category} has no ${key}`);
  } else {
    const article = entry.category === 'insert' ? 'an' : 'a';
    if (entry.sizing === 'thread') fail(where, `${article} ${entry.category} needs lengths, so sizing can't be "thread"`);
    if (entry.category === 'insert' && entry.sizing !== 'thread-length') fail(where, 'an insert must use sizing "thread-length" (its inner machine thread)');
    if (!HEADS.has(entry.head)) fail(where, `head must be one of ${[...HEADS].join(', ')}`);
    if (!DRIVES.has(entry.drive)) fail(where, `drive must be one of ${[...DRIVES].join(', ')}`);
  }
  if (!('aliases' in entry)) return;
  if (!Array.isArray(entry.aliases) || entry.aliases.length === 0) return fail(where, 'aliases must be a non-empty array when present');
  const seen = new Set();
  for (const alias of entry.aliases) {
    if (typeof alias !== 'string' || !alias.trim()) { fail(where, 'aliases must be non-empty strings'); continue; }
    const key = alias.trim().toLowerCase();
    if (seen.has(key)) fail(where, `duplicate alias "${alias}"`);
    seen.add(key);
  }
}
