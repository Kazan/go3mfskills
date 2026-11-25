import type { Catalog, Category, HardwareType, SizeLengths, SizeSystem } from './catalog.ts';

/** A request the model can fix; the message says how. */
export class QueryError extends Error {
  override name = 'QueryError';
}

export const STOCK_NOTICE = 'Lengths are suggested organizer sizes, not a confirmed inventory.';

const HEAD_TERMS: Record<string, string[]> = {
  socket: ['socket', 'cap'],
  button: ['button'],
  low_profile: ['low', 'profile', 'wide', 'thin', 'wafer'],
  countersunk: ['countersunk', 'csk', 'flat'],
  pan: ['pan'],
  hex: ['hex', 'hexagon'],
  round: ['round', 'dome', 'domed'],
};
const DRIVE_TERMS: Record<string, string[]> = {
  hex_socket: ['hex', 'socket', 'allen', 'inbus'],
  phillips: ['phillips', 'ph', 'cross'],
  pozidriv: ['pozidriv', 'pozi', 'pz'],
  external_hex: ['hex', 'external', 'hexagon'],
  none: [],
};
const STOPWORDS = new Set(['a', 'an', 'and', 'the', 'for', 'of', 'with', 'in', 'to', 'or']);
// Sizes typed into free text ("M3 x 10") belong in the structured filters, not in text matching.
const SIZE_LIKE = /^(m?\d+(\.\d+)?|x|mm)$/;

type Field = 'name' | 'alias' | 'category' | 'head' | 'drive' | 'note';
const FIELD_WEIGHT: Record<Field, number> = { name: 3, alias: 2, category: 2, head: 2, drive: 2, note: 1 };

/** Lowercases, splits on punctuation and drops a plural "s", so "Socket-head screws" matches "socket head screw". */
export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^a-z0-9.]+/)
    .map(token => token.replace(/^\.+|\.+$/g, ''))
    .filter(Boolean)
    .map(token => (token.length > 3 && token.endsWith('s') && !token.endsWith('ss') ? token.slice(0, -1) : token));
}

interface IndexedType {
  type: HardwareType;
  /** Each token with the most important field it appears in. */
  terms: Map<string, Field>;
  phrases: Set<string>;
}

function indexType(type: HardwareType): IndexedType {
  const terms = new Map<string, Field>();
  const add = (field: Field, tokens: string[]) => {
    for (const token of tokens) {
      const current = terms.get(token);
      if (!current || FIELD_WEIGHT[field] > FIELD_WEIGHT[current]) terms.set(token, field);
    }
  };
  add('name', [...tokenize(type.id.replaceAll('_', ' ')), ...tokenize(type.name)]);
  for (const alias of type.aliases) add('alias', tokenize(alias));
  add('category', tokenize(type.category));
  if (type.head) add('head', HEAD_TERMS[type.head] ?? tokenize(type.head.replaceAll('_', ' ')));
  if (type.drive) add('drive', DRIVE_TERMS[type.drive] ?? tokenize(type.drive.replaceAll('_', ' ')));
  add('note', tokenize(type.note));
  const phrases = new Set([type.id.replaceAll('_', ' '), type.name, ...type.aliases].map(text => tokenize(text).join(' ')));
  return { type, terms, phrases };
}

const indexCache = new WeakMap<Catalog, IndexedType[]>();
function indexOf(catalog: Catalog): IndexedType[] {
  let index = indexCache.get(catalog);
  if (!index) {
    index = catalog.types.map(indexType);
    indexCache.set(catalog, index);
  }
  return index;
}

export interface SearchInput {
  query?: string | undefined;
  category?: Category | undefined;
  head?: string | undefined;
  drive?: string | undefined;
  thread?: string | undefined;
  diameter_mm?: number | undefined;
  length_mm?: number | undefined;
}

export interface TypeSummary {
  id: string;
  name: string;
  note: string;
  category: Category;
  head?: string;
  drive?: string;
  size_system: SizeSystem;
  icon_uri: string;
}

export interface SearchMatch extends TypeSummary {
  sizes: string[];
  match_reasons: string[];
}

export interface SearchResult {
  matches: SearchMatch[];
  ignored_terms: string[];
  explanation?: string;
}

export function summarize(type: HardwareType): TypeSummary {
  return {
    id: type.id,
    name: type.name,
    note: type.note,
    category: type.category,
    ...(type.head === undefined ? {} : { head: type.head }),
    ...(type.drive === undefined ? {} : { drive: type.drive }),
    size_system: type.sizeSystem,
    icon_uri: type.iconUri,
  };
}

/** Normalizes "m3" to "M3" and checks the thread exists in the catalog. */
function resolveThread(catalog: Catalog, thread: string): string {
  const normalized = thread.trim().toUpperCase();
  if (!catalog.threads.includes(normalized)) {
    throw new QueryError(`Thread "${thread}" isn't in the catalog. Valid threads: ${catalog.threads.join(', ')}. For wood screws, use diameter_mm.`);
  }
  return normalized;
}

function resolveDiameter(catalog: Catalog, diameter: number): string {
  const key = String(diameter);
  if (!catalog.diameters.includes(key)) {
    throw new QueryError(`Wood-screw diameter ${diameter} mm isn't in the catalog. Valid diameters: ${catalog.diameters.join(', ')}. For machine threads, use thread.`);
  }
  return key;
}

export function searchIcons(catalog: Catalog, input: SearchInput): SearchResult {
  const { category, head, drive, length_mm: length } = input;
  const query = input.query?.trim() ?? '';
  if (!query && [category, head, drive, input.thread, input.diameter_mm, length].every(value => value === undefined)) {
    throw new QueryError('Give at least one of query, category, head, drive, thread, diameter_mm or length_mm.');
  }
  if (input.thread !== undefined && input.diameter_mm !== undefined) {
    throw new QueryError('thread (machine thread, like M5) and diameter_mm (wood-screw diameter) are separate size systems; give only one.');
  }
  if (category === 'nut' || category === 'washer') {
    const misfit = (['head', 'drive', 'diameter_mm', 'length_mm'] as const).filter(key => input[key] !== undefined);
    if (misfit.length) throw new QueryError(`A ${category} has no ${misfit.join(' or ')}; remove ${misfit.length > 1 ? 'those filters' : 'that filter'}.`);
  }
  const thread = input.thread === undefined ? undefined : resolveThread(catalog, input.thread);
  const diameter = input.diameter_mm === undefined ? undefined : resolveDiameter(catalog, input.diameter_mm);

  const index = indexOf(catalog);
  const allTerms = new Set(index.flatMap(entry => [...entry.terms.keys()]));
  const tokens = tokenize(query).filter(token => !STOPWORDS.has(token));
  const ignored = tokens.filter(token => SIZE_LIKE.test(token) && !allTerms.has(token));
  const required = [...new Set(tokens.filter(token => !ignored.includes(token)))];
  const phrase = tokenize(query).join(' ');

  const scored: { match: SearchMatch; score: number }[] = [];
  for (const { type, terms, phrases } of index) {
    const reasons: string[] = [];
    if (category !== undefined) {
      if (type.category !== category) continue;
      reasons.push(`category ${category}`);
    }
    if (head !== undefined) {
      if (type.head !== head) continue;
      reasons.push(`head ${head}`);
    }
    if (drive !== undefined) {
      if (type.drive !== drive) continue;
      reasons.push(`drive ${drive}`);
    }
    const sizes = selectSizes(type, thread, diameter);
    if (!sizes.length) continue;
    if (thread) reasons.push(`available in ${thread}`);
    if (diameter) reasons.push(`available in diameter ${diameter} mm`);
    if (length !== undefined) {
      const withLength = sizes.filter(({ lengths_mm }) => lengths_mm?.includes(length));
      if (!withLength.length) continue;
      reasons.push(`${length} mm length listed for ${withLength.map(({ size }) => size).join(', ')}`);
    }

    let score = 0;
    const byField = new Map<Field, string[]>();
    if (required.some(term => !terms.has(term))) continue;
    for (const term of required) {
      const field = terms.get(term) as Field;
      score += FIELD_WEIGHT[field];
      byField.set(field, [...(byField.get(field) ?? []), term]);
    }
    if (phrase && phrases.has(phrase)) score += 100;
    for (const [field, matched] of byField) reasons.push(`${field} matches ${matched.join(', ')}`);
    scored.push({
      score,
      match: { ...summarize(type), sizes: type.sizes.map(({ size }) => size), match_reasons: reasons },
    });
  }
  // Array.prototype.sort is stable, so equal scores keep catalog order.
  scored.sort((a, b) => b.score - a.score);
  const result: SearchResult = { matches: scored.map(({ match }) => match), ignored_terms: ignored };
  if (!result.matches.length) result.explanation = explainNoMatch(index, required);
  return result;
}

function selectSizes(type: HardwareType, thread: string | undefined, diameter: string | undefined): SizeLengths[] {
  if (thread) return type.sizeSystem === 'metric_thread' ? type.sizes.filter(({ size }) => size === thread) : [];
  if (diameter) return type.sizeSystem === 'wood_diameter' ? type.sizes.filter(({ size }) => size === diameter) : [];
  return type.sizes;
}

function explainNoMatch(index: IndexedType[], required: string[]): string {
  const unknown = required.filter(term => !index.some(({ terms }) => terms.has(term)));
  if (unknown.length) return `No hardware type in the catalog mentions: ${unknown.join(', ')}. No icon exists for it.`;
  if (required.length) return `No single hardware type matches all of the terms (${required.join(', ')}) together with the filters.`;
  return 'No hardware type matches these filters.';
}

export interface CombinationsInput {
  thread?: string | undefined;
  diameter_mm?: number | undefined;
  ids?: string[] | undefined;
}

export interface TypeCombinations extends TypeSummary {
  sizing: HardwareType['sizing'];
  sizes: SizeLengths[];
}

export interface CombinationsResult {
  types: TypeCombinations[];
  related: { thread?: string; diameter_mm?: number; note: string }[];
  notice: string;
}

export function listCombinations(catalog: Catalog, input: CombinationsInput): CombinationsResult {
  const given = (['thread', 'diameter_mm', 'ids'] as const).filter(key => input[key] !== undefined);
  if (given.length !== 1) {
    throw new QueryError('Give exactly one of thread (for example "M5"), diameter_mm (wood screws, for example 5) or ids.');
  }
  const related: CombinationsResult['related'] = [];
  let picked: { type: HardwareType; sizes: SizeLengths[] }[];

  if (input.thread !== undefined) {
    const thread = resolveThread(catalog, input.thread);
    picked = catalog.types.map(type => ({ type, sizes: selectSizes(type, thread, undefined) }));
    const sameDiameter = thread.slice(1);
    if (catalog.diameters.includes(sameDiameter)) {
      related.push({ diameter_mm: Number(sameDiameter), note: `${sameDiameter} mm wood screws use a separate size system; ask with diameter_mm: ${sameDiameter}.` });
    }
  } else if (input.diameter_mm !== undefined) {
    const diameter = resolveDiameter(catalog, input.diameter_mm);
    picked = catalog.types.map(type => ({ type, sizes: selectSizes(type, undefined, diameter) }));
    if (catalog.threads.includes(`M${diameter}`)) {
      related.push({ thread: `M${diameter}`, note: `M${diameter} machine hardware uses a separate size system; ask with thread: "M${diameter}".` });
    }
  } else {
    const ids = input.ids ?? [];
    if (!ids.length) throw new QueryError('ids must list at least one hardware id.');
    const unknown = ids.filter(id => !catalog.byId.has(id));
    if (unknown.length) {
      throw new QueryError(`Unknown hardware id${unknown.length > 1 ? 's' : ''}: ${unknown.join(', ')}. Valid ids: ${[...catalog.byId.keys()].join(', ')}.`);
    }
    const wanted = new Set(ids);
    picked = catalog.types.filter(type => wanted.has(type.id)).map(type => ({ type, sizes: type.sizes }));
  }

  return {
    types: picked
      .filter(({ sizes }) => sizes.length)
      .map(({ type, sizes }) => ({ ...summarize(type), sizing: type.sizing, sizes })),
    related,
    notice: STOCK_NOTICE,
  };
}

export interface IconResult extends TypeSummary {
  mime_type: 'image/svg+xml';
  width_mm: number;
  height_mm: number;
  view_box: string;
  svg: string;
}

export function getIcon(catalog: Catalog, id: string): IconResult {
  const type = catalog.byId.get(id);
  const icon = catalog.icons.get(id);
  if (!type || !icon) {
    throw new QueryError(`Unknown hardware id "${id}". Valid ids: ${[...catalog.byId.keys()].join(', ')}. Use search_icons to find one.`);
  }
  return {
    ...summarize(type),
    mime_type: 'image/svg+xml',
    width_mm: icon.widthMm,
    height_mm: icon.heightMm,
    view_box: icon.viewBox,
    svg: icon.svg,
  };
}
