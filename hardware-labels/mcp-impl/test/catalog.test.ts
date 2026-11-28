import assert from 'node:assert/strict';
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, before, describe, test } from 'node:test';

import { validateHardware } from '../../catalog.mjs';
import { CatalogError, defaultDataDir, loadCatalog } from '../src/catalog.ts';

const realData = JSON.parse(await readFile(path.join(defaultDataDir, 'hardware.json'), 'utf8'));

/** Validates a copy of hardware.json with one entry changed. */
function problemsWith(id: string, change: (entry: Record<string, unknown>) => void): string[] {
  const data = structuredClone(realData);
  change(data.hardware.find((entry: { id: string }) => entry.id === id));
  return validateHardware(data);
}

describe('validateHardware search fields', () => {
  test('accepts the real catalog', () => {
    assert.deepEqual(validateHardware(realData), []);
  });

  test('requires a known category', () => {
    assert.match(problemsWith('hex_nut', entry => delete entry.category).join(), /missing category/);
    assert.match(problemsWith('hex_nut', entry => (entry.category = 'rivet')).join(), /category must be one of/);
  });

  test('keeps nuts and washers sized by thread, without head or drive', () => {
    assert.match(problemsWith('hex_nut', entry => (entry.head = 'hex')).join(), /a nut has no head/);
    assert.match(problemsWith('flat_washer', entry => (entry.drive = 'none')).join(), /a washer has no drive/);
    assert.match(problemsWith('hex_head_bolt', entry => (entry.category = 'nut')).join(), /a nut must use sizing "thread"/);
  });

  test('requires a known head and drive on screws and bolts', () => {
    assert.match(problemsWith('pan_head_screw', entry => delete entry.head).join(), /head must be one of/);
    assert.match(problemsWith('pan_head_screw', entry => (entry.drive = 'torx')).join(), /drive must be one of/);
    assert.match(problemsWith('hex_nut', entry => Object.assign(entry, { category: 'bolt', head: 'hex', drive: 'external_hex' })).join(), /sizing can't be "thread"/);
  });

  test('requires inserts to use thread-length sizing', () => {
    assert.match(problemsWith('wood_threaded_insert', entry => Object.assign(entry, { sizing: 'diameter-length', sizes: { 6: [13] } })).join(), /an insert must use sizing "thread-length"/);
    assert.match(problemsWith('wood_threaded_insert', entry => Object.assign(entry, { sizing: 'thread', glyphs: ['insert'], sizes: ['M6'] })).join(), /an insert needs lengths/);
  });

  test('checks aliases', () => {
    assert.match(problemsWith('hex_nut', entry => (entry.aliases = [])).join(), /non-empty array/);
    assert.match(problemsWith('hex_nut', entry => (entry.aliases = [' '])).join(), /non-empty strings/);
    assert.match(problemsWith('hex_nut', entry => (entry.aliases = ['Nut', 'nut'])).join(), /duplicate alias "nut"/);
  });
});

describe('loadCatalog', () => {
  let dir: string;
  before(async () => {
    dir = await mkdtemp(path.join(tmpdir(), 'hardware-icons-'));
  });
  after(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  /** Copies the real data into a fresh folder, so each test can break one thing. */
  async function copyData(name: string): Promise<string> {
    const target = path.join(dir, name);
    await cp(path.join(defaultDataDir, 'icons'), path.join(target, 'icons'), { recursive: true });
    await cp(path.join(defaultDataDir, 'hardware.json'), path.join(target, 'hardware.json'));
    return target;
  }

  test('loads every type with its icon and sorted sizes', async () => {
    const catalog = await loadCatalog(await copyData('ok'));
    assert.equal(catalog.types.length, catalog.icons.size);
    assert.equal(catalog.threads[0], 'M2.5');
    assert.equal(catalog.diameters[0], '2.5');
    assert.equal(catalog.byId.get('hex_nut')?.iconUri, 'hardware-icons://icons/hex_nut.svg');
  });

  test('reports a missing hardware.json', async () => {
    await assert.rejects(loadCatalog(path.join(dir, 'nowhere')), (error: unknown) => error instanceof CatalogError && /hardware\.json could not be read/.test(error.message));
  });

  test('reports every bad icon at once', async () => {
    const data = await copyData('bad-icons');
    await rm(path.join(data, 'icons', 'hex_nut.svg'));
    const wing = path.join(data, 'icons', 'wing_nut.svg');
    await writeFile(wing, (await readFile(wing, 'utf8')).replace('<path', '<path fill="white"'));
    await assert.rejects(loadCatalog(data), (error: unknown) => {
      assert.ok(error instanceof CatalogError);
      assert.equal(error.problems.length, 2);
      assert.match(error.problems[0] ?? '', /icons\/hex_nut\.svg: could not be read/);
      assert.match(error.problems[1] ?? '', /icons\/wing_nut\.svg: still has white shapes/);
      return true;
    });
  });

  test('reports an invalid hardware.json before reading icons', async () => {
    const data = await copyData('bad-json');
    await writeFile(path.join(data, 'hardware.json'), JSON.stringify({ units: 'in', hardware: [] }));
    await assert.rejects(loadCatalog(data), /units: must be "mm"/);
  });
});
