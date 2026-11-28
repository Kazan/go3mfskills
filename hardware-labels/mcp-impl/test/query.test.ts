import assert from 'node:assert/strict';
import { before, describe, test } from 'node:test';

import { loadCatalog } from '../src/catalog.ts';
import type { Catalog } from '../src/catalog.ts';
import { getIcon, listCombinations, QueryError, searchIcons, tokenize } from '../src/query.ts';

let catalog: Catalog;
before(async () => {
  catalog = await loadCatalog();
});

const ids = (input: Parameters<typeof searchIcons>[1]) => searchIcons(catalog, input).matches.map(match => match.id);

describe('tokenize', () => {
  test('lowercases, splits punctuation and drops plural s', () => {
    assert.deepEqual(tokenize('Socket-head SCREWS, M2.5 x 10'), ['socket', 'head', 'screw', 'm2.5', 'x', '10']);
  });
  test('keeps short words and double s', () => {
    assert.deepEqual(tokenize('gas press bus'), ['gas', 'press', 'bus']);
  });
});

describe('searchIcons', () => {
  test('finds the socket-head cap screw from an everyday description, ignoring sizes in the text', () => {
    const result = searchIcons(catalog, { query: 'M3 x 10 Allen socket-head cap screw' });
    assert.deepEqual(result.matches.map(match => match.id), ['socket_head_cap_screw']);
    assert.deepEqual(result.ignored_terms, ['m3', 'x', '10']);
  });

  test('narrows wood screws by drive, diameter and length', () => {
    assert.deepEqual(ids({ query: 'Phillips countersunk wood screw', diameter_mm: 4, length_mm: 30 }), ['wood_screw_ph_countersunk']);
  });

  test('matches aliases with thread and length filters', () => {
    assert.deepEqual(ids({ query: 'Coach bolt', thread: 'm6', length_mm: 40 }), ['carriage_bolt']);
  });

  test('requires every query word, so lock washers exclude lock nuts', () => {
    assert.deepEqual(ids({ query: 'Lock washer', thread: 'M4' }), ['split_lock_washer', 'serrated_lock_washer']);
  });

  test('finds threaded inserts by alias and size', () => {
    assert.deepEqual(ids({ query: 'furniture insert', thread: 'M8', length_mm: 15 }), ['wood_threaded_insert']);
    assert.deepEqual(ids({ query: 'heat-set insert', thread: 'M3', length_mm: 5 }), ['heat_set_insert']);
    assert.deepEqual(ids({ category: 'insert' }), ['wood_threaded_insert', 'heat_set_insert']);
  });

  test('explains words that match nothing', () => {
    const result = searchIcons(catalog, { query: 'Torx screw' });
    assert.deepEqual(result.matches, []);
    assert.match(result.explanation ?? '', /torx/);
  });

  test('ranks an exact name above partial matches', () => {
    assert.equal(ids({ query: 'hex nut' })[0], 'hex_nut');
  });

  test('filters by structured fields alone', () => {
    assert.deepEqual(ids({ category: 'bolt' }), ['hex_head_bolt', 'carriage_bolt']);
    assert.deepEqual(ids({ head: 'countersunk', drive: 'pozidriv' }), ['wood_screw_pz_countersunk']);
  });

  test('keeps thread and wood-diameter systems apart', () => {
    assert.ok(!ids({ thread: 'M5' }).some(id => id.startsWith('wood_screw')));
    assert.deepEqual(ids({ diameter_mm: 5 }), ['wood_screw_ph_countersunk', 'wood_screw_pz_countersunk']);
  });

  test('drops thread-only types when a length is given', () => {
    assert.ok(!ids({ thread: 'M5', length_mm: 20 }).some(id => id.endsWith('_nut') || id.endsWith('_washer')));
  });

  test('a length must exist for the given size', () => {
    assert.ok(!ids({ thread: 'M5', length_mm: 100 }).includes('socket_head_cap_screw'));
    assert.ok(ids({ length_mm: 100 }).includes('socket_head_cap_screw'));
  });

  test('rejects requests the model can fix', () => {
    assert.throws(() => searchIcons(catalog, {}), QueryError);
    assert.throws(() => searchIcons(catalog, { query: '   ' }), QueryError);
    assert.throws(() => searchIcons(catalog, { thread: 'M5', diameter_mm: 5 }), /separate size systems/);
    assert.throws(() => searchIcons(catalog, { thread: 'M12' }), /Valid threads: M2\.5, M3/);
    assert.throws(() => searchIcons(catalog, { diameter_mm: 7 }), /Valid diameters: 2\.5, 3/);
    assert.throws(() => searchIcons(catalog, { category: 'nut', head: 'hex', length_mm: 10 }), /A nut has no head or length_mm/);
  });
});

describe('listCombinations', () => {
  test('lists every type in a thread, pointing at the matching wood diameter', () => {
    const result = listCombinations(catalog, { thread: 'm5' });
    const types = result.types.map(type => type.id);
    assert.ok(types.includes('carriage_bolt'));
    assert.ok(types.includes('hex_nut'));
    assert.ok(!types.some(id => id.startsWith('wood_screw')));
    assert.deepEqual(result.types.find(type => type.id === 'hex_nut')?.sizes, [{ size: 'M5', lengths_mm: null }]);
    assert.deepEqual(result.related, [{ diameter_mm: 5, note: '5 mm wood screws use a separate size system; ask with diameter_mm: 5.' }]);
    assert.match(result.notice, /not a confirmed inventory/);
  });

  test('omits types that do not come in a size', () => {
    assert.ok(!listCombinations(catalog, { thread: 'M2.5' }).types.some(type => type.id === 'carriage_bolt'));
  });

  test('lists wood diameters and points back at the thread', () => {
    const result = listCombinations(catalog, { diameter_mm: 5 });
    assert.deepEqual(result.types.map(type => type.id), ['wood_screw_ph_countersunk', 'wood_screw_pz_countersunk']);
    assert.equal(result.related[0]?.thread, 'M5');
  });

  test('lists every size of the given ids in catalog and numeric order', () => {
    const result = listCombinations(catalog, { ids: ['pan_head_screw', 'wood_screw_ph_countersunk', 'pan_head_screw'] });
    assert.deepEqual(result.types.map(type => type.id), ['wood_screw_ph_countersunk', 'pan_head_screw']);
    assert.deepEqual(result.types[0]?.sizes.map(size => size.size), ['2.5', '3', '4', '5', '6', '8']);
  });

  test('rejects anything but exactly one selector', () => {
    assert.throws(() => listCombinations(catalog, {}), /exactly one/);
    assert.throws(() => listCombinations(catalog, { thread: 'M5', ids: ['hex_nut'] }), /exactly one/);
    assert.throws(() => listCombinations(catalog, { thread: 'M12' }), /Valid threads/);
    assert.throws(() => listCombinations(catalog, { ids: [] }), /at least one/);
    assert.throws(() => listCombinations(catalog, { ids: ['torx_screw'] }), /Unknown hardware id: torx_screw/);
  });
});

describe('getIcon', () => {
  test('returns the SVG with its size', () => {
    const icon = getIcon(catalog, 'hex_nut');
    assert.equal(icon.mime_type, 'image/svg+xml');
    assert.ok(icon.width_mm > 0 && icon.height_mm > 0);
    assert.match(icon.svg, /<svg\b/);
  });

  test('rejects unknown ids', () => {
    assert.throws(() => getIcon(catalog, 'torx_screw'), QueryError);
  });
});
