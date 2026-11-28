import { McpServer, ResourceNotFoundError, ResourceTemplate } from '@modelcontextprotocol/server';
import * as z from 'zod/v4';

import { CATEGORIES, DRIVES, HEADS } from '../../catalog.mjs';
import type { Catalog, Category } from './catalog.ts';
import { getIcon, listCombinations, searchIcons } from './query.ts';

const INSTRUCTIONS = `Read-only catalog of hardware icons (screws, bolts, threaded inserts, nuts and washers) for printed organizer labels.
Use search_icons to find hardware ids from a description, get_icon to fetch an icon's SVG, and list_combinations to see which sizes and lengths each type comes in.
Machine threads (thread: "M5") and wood-screw diameters (diameter_mm: 5) are separate size systems.
This server returns icons and catalog data only. Label text, label design and layout are up to the client.`;

const tuple = <T extends string>(values: Set<string>) => [...values] as [T, ...T[]];
const categoryEnum = z.enum(tuple<Category>(CATEGORIES));
const headEnum = z.enum(tuple(HEADS));
const driveEnum = z.enum(tuple(DRIVES));

const ANNOTATIONS = { readOnlyHint: true, idempotentHint: true, openWorldHint: false } as const;

const typeSummary = {
  id: z.string(),
  name: z.string(),
  note: z.string(),
  category: categoryEnum,
  head: headEnum.optional(),
  drive: driveEnum.optional(),
  size_system: z.enum(['metric_thread', 'wood_diameter']),
  icon_uri: z.string(),
};
const sizeLengths = z.object({
  size: z.string(),
  lengths_mm: z.array(z.number()).nullable().describe('null for hardware sized by thread alone, such as nuts and washers'),
});
const threadInput = z
  .string()
  .regex(/^\s*[Mm]\d+(\.\d+)?\s*$/, 'Use a metric thread such as "M5".')
  .describe('Metric machine thread, such as "M5". Does not match wood screws.');
const diameterInput = z.number().positive().describe('Wood-screw diameter in mm, such as 5. Does not match machine hardware.');

/** Builds one server instance over a loaded catalog. */
export function createServer(catalog: Catalog, version = '0.0.0'): McpServer {
  const ids = catalog.types.map(type => type.id) as [string, ...string[]];
  const idInput = z.enum(ids).describe('Hardware id from search_icons or list_combinations, such as "socket_head_cap_screw".');
  const server = new McpServer({ name: 'hardware-icons', version }, { instructions: INSTRUCTIONS });

  const json = (value: object) => ({ type: 'text' as const, text: JSON.stringify(value, null, 2) });

  server.registerTool(
    'search_icons',
    {
      title: 'Search hardware icons',
      description:
        'Find hardware icons by description and filters. All query words must match (names, aliases such as "allen" or "coach bolt", head, drive and notes); sizes typed in the query are ignored, so use thread, diameter_mm and length_mm for sizes. Returns ids and icon URIs; call get_icon for the SVG.',
      inputSchema: z.object({
        query: z.string().max(200).optional().describe('Free text, such as "Phillips countersunk wood screw" or "lock washer".'),
        category: categoryEnum.optional(),
        head: headEnum.optional().describe('Head shape. Screws, bolts and inserts only.'),
        drive: driveEnum.optional().describe('Drive type. Screws, bolts and inserts only.'),
        thread: threadInput.optional(),
        diameter_mm: diameterInput.optional(),
        length_mm: z.number().positive().optional().describe('Length in mm; keeps only types listing that length.'),
      }),
      outputSchema: z.object({
        matches: z.array(z.object({ ...typeSummary, sizes: z.array(z.string()), match_reasons: z.array(z.string()) })),
        ignored_terms: z.array(z.string()),
        explanation: z.string().optional(),
      }),
      annotations: ANNOTATIONS,
    },
    async input => {
      const result = searchIcons(catalog, input);
      return { content: [json(result)], structuredContent: { ...result } };
    },
  );

  server.registerTool(
    'get_icon',
    {
      title: 'Get a hardware icon',
      description: 'Return one icon as SVG with its size in mm, plus the hardware type it shows. The SVG is black on transparent, sized in mm.',
      inputSchema: z.object({ id: idInput }),
      outputSchema: z.object({
        ...typeSummary,
        mime_type: z.literal('image/svg+xml'),
        width_mm: z.number(),
        height_mm: z.number(),
        view_box: z.string(),
        svg: z.string(),
      }),
      annotations: ANNOTATIONS,
    },
    async ({ id }) => {
      const icon = getIcon(catalog, id);
      const { svg, ...metadata } = icon;
      return {
        content: [json(metadata), { type: 'resource', resource: { uri: icon.icon_uri, mimeType: icon.mime_type, text: svg } }],
        structuredContent: { ...icon },
      };
    },
  );

  server.registerTool(
    'list_combinations',
    {
      title: 'List size combinations',
      description:
        'List which hardware types come in a size, and in which lengths. Give exactly one of thread (machine hardware, such as "M5"), diameter_mm (wood screws, such as 5) or ids (to list every size of those types). Lengths are suggested organizer sizes, not inventory.',
      inputSchema: z.object({
        thread: threadInput.optional(),
        diameter_mm: diameterInput.optional(),
        ids: z.array(idInput).min(1).optional(),
      }),
      outputSchema: z.object({
        query: z.object({ thread: z.string().optional(), diameter_mm: z.number().optional(), ids: z.array(z.string()).optional() }),
        types: z.array(z.object({ ...typeSummary, sizing: z.enum(['thread', 'thread-length', 'diameter-length']), sizes: z.array(sizeLengths) })),
        related: z.array(z.object({ thread: z.string().optional(), diameter_mm: z.number().optional(), note: z.string() })),
        notice: z.string(),
      }),
      annotations: ANNOTATIONS,
    },
    async input => {
      const result = { query: input, ...listCombinations(catalog, input) };
      return { content: [json(result)], structuredContent: result };
    },
  );

  server.registerResource(
    'hardware-icon',
    new ResourceTemplate('hardware-icons://icons/{id}.svg', {
      list: async () => ({
        resources: catalog.types.map(type => ({ uri: type.iconUri, name: type.id, title: type.name, description: type.note, mimeType: 'image/svg+xml' })),
      }),
      complete: { id: value => ids.filter(id => id.startsWith(value)) },
    }),
    { title: 'Hardware icon', description: 'One hardware icon as SVG, sized in mm.', mimeType: 'image/svg+xml' },
    async (uri, variables) => {
      const id = String(variables.id);
      const icon = catalog.icons.get(id);
      if (!icon) throw new ResourceNotFoundError(uri.href, `No hardware icon "${id}". Use search_icons to find an id.`);
      return { contents: [{ uri: uri.href, mimeType: 'image/svg+xml', text: icon.svg }] };
    },
  );

  return server;
}
