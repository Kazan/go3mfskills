import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { sizeNumber, validateHardware } from '../../catalog.mjs';

export type Category = 'screw' | 'bolt' | 'insert' | 'nut' | 'washer';
export type Sizing = 'thread' | 'thread-length' | 'diameter-length';
/** Machine threads (`M5`) and wood-screw diameters (`5`) are separate size systems. */
export type SizeSystem = 'metric_thread' | 'wood_diameter';

export interface SizeLengths {
  size: string;
  /** `null` for types sized by thread alone, such as nuts and washers. */
  lengths_mm: number[] | null;
}

export interface HardwareType {
  id: string;
  name: string;
  note: string;
  category: Category;
  head?: string;
  drive?: string;
  aliases: string[];
  sizing: Sizing;
  sizeSystem: SizeSystem;
  sizes: SizeLengths[];
  iconUri: string;
}

export interface Icon {
  svg: string;
  widthMm: number;
  heightMm: number;
  viewBox: string;
}

export interface Catalog {
  dataDir: string;
  types: HardwareType[];
  byId: Map<string, HardwareType>;
  icons: Map<string, Icon>;
  /** Machine threads in ascending order, for example `M2.5`. */
  threads: string[];
  /** Wood-screw diameters in ascending order, for example `2.5`. */
  diameters: string[];
}

export class CatalogError extends Error {
  readonly problems: string[];

  constructor(problems: string[]) {
    super(`hardware catalog is invalid:\n  - ${problems.join('\n  - ')}`);
    this.name = 'CatalogError';
    this.problems = problems;
  }
}

/** The hardware-labels folder this server ships in. */
export const defaultDataDir = fileURLToPath(new URL('../../', import.meta.url));

export const iconUri = (id: string) => `hardware-icons://icons/${id}.svg`;

interface RawEntry {
  id: string;
  name: string;
  note: string;
  category: Category;
  head?: string;
  drive?: string;
  aliases?: string[];
  icon: string;
  sizing: Sizing;
  sizes: string[] | Record<string, number[]>;
}

/**
 * Loads and validates hardware.json and every icon it references.
 * Throws a CatalogError listing every problem, so a broken catalog never serves partial data.
 */
export async function loadCatalog(dataDir: string = process.env.HARDWARE_LABELS_DIR || defaultDataDir): Promise<Catalog> {
  const root = path.resolve(dataDir);
  let data: unknown;
  try {
    data = JSON.parse(await readFile(path.join(root, 'hardware.json'), 'utf8'));
  } catch (error) {
    throw new CatalogError([`hardware.json could not be read from ${root}: ${(error as Error).message}`]);
  }
  const problems = validateHardware(data);
  if (problems.length) throw new CatalogError(problems);

  const entries = (data as { hardware: RawEntry[] }).hardware;
  const icons = new Map<string, Icon>();
  for (const entry of entries) {
    // validateHardware guarantees entry.icon is exactly icons/<snake_case id>.svg, so it stays inside root.
    let svg: string;
    try {
      svg = await readFile(path.join(root, entry.icon), 'utf8');
    } catch (error) {
      problems.push(`${entry.icon}: could not be read: ${(error as Error).message}`);
      continue;
    }
    const icon = parseIcon(svg);
    if (typeof icon === 'string') problems.push(`${entry.icon}: ${icon}`);
    else icons.set(entry.id, icon);
  }
  if (problems.length) throw new CatalogError(problems);

  const types = entries.map(toHardwareType);
  const threads = new Set<string>();
  const diameters = new Set<string>();
  for (const type of types) {
    for (const { size } of type.sizes) (type.sizeSystem === 'metric_thread' ? threads : diameters).add(size);
  }
  const ascending = (values: Set<string>) => [...values].sort((a, b) => sizeNumber(a) - sizeNumber(b));
  return {
    dataDir: root,
    types,
    byId: new Map(types.map(type => [type.id, type])),
    icons,
    threads: ascending(threads),
    diameters: ascending(diameters),
  };
}

function toHardwareType(entry: RawEntry): HardwareType {
  const sizes: SizeLengths[] = Array.isArray(entry.sizes)
    ? entry.sizes.map(size => ({ size, lengths_mm: null }))
    : // JavaScript lists integer-like keys ("3") before others ("2.5"), so restore numeric order.
      Object.entries(entry.sizes)
        .map(([size, lengths]) => ({ size, lengths_mm: lengths }))
        .sort((a, b) => sizeNumber(a.size) - sizeNumber(b.size));
  return {
    id: entry.id,
    name: entry.name,
    note: entry.note,
    category: entry.category,
    ...(entry.head === undefined ? {} : { head: entry.head }),
    ...(entry.drive === undefined ? {} : { drive: entry.drive }),
    aliases: entry.aliases ?? [],
    sizing: entry.sizing,
    sizeSystem: entry.sizing === 'diameter-length' ? 'wood_diameter' : 'metric_thread',
    sizes,
    iconUri: iconUri(entry.id),
  };
}

/** Reads the root element's size, or returns a description of the problem. */
function parseIcon(svg: string): Icon | string {
  const rootTag = /<svg\b[^>]*>/.exec(svg)?.[0];
  if (!rootTag) return 'not an SVG file';
  const attribute = (name: string) => new RegExp(`\\s${name}="([^"]*)"`).exec(rootTag)?.[1];
  const width = /^(\d+(?:\.\d+)?)mm$/.exec(attribute('width') ?? '')?.[1];
  const height = /^(\d+(?:\.\d+)?)mm$/.exec(attribute('height') ?? '')?.[1];
  const viewBox = attribute('viewBox');
  if (!width || !height || !viewBox) return 'root <svg> needs width and height in mm and a viewBox; run flatten_icons.py';
  if (/fill="white"|stroke="white"/.test(svg)) return 'still has white shapes, so it is not flattened; run flatten_icons.py';
  return { svg, widthMm: Number(width), heightMm: Number(height), viewBox };
}
