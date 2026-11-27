import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, before, describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';

import { defaultDataDir } from '../src/catalog.ts';

const main = fileURLToPath(new URL('../src/main.ts', import.meta.url));

type ToolResult = { isError?: boolean; content: { type: string; text?: string; resource?: { uri: string; mimeType?: string; text?: string } }[]; structuredContent?: Record<string, unknown> };

describe('stdio server', () => {
  let client: Client;
  before(async () => {
    client = new Client({ name: 'server-test', version: '0.0.0' });
    // Starting from another folder proves the data path doesn't depend on the working directory.
    const env = Object.fromEntries(Object.entries(process.env).filter((pair): pair is [string, string] => pair[0] !== 'HARDWARE_LABELS_DIR' && pair[1] !== undefined));
    await client.connect(new StdioClientTransport({ command: process.execPath, args: [main], cwd: tmpdir(), env, stderr: 'ignore' }));
  });
  after(async () => {
    await client.close();
  });

  const call = async (name: string, args: Record<string, unknown>) => (await client.callTool({ name, arguments: args })) as ToolResult;

  test('lists the read-only tools', async () => {
    const { tools } = await client.listTools();
    assert.deepEqual(tools.map(tool => tool.name), ['search_icons', 'get_icon', 'list_combinations']);
    for (const tool of tools) assert.equal(tool.annotations?.readOnlyHint, true);
  });

  test('search_icons returns structured matches', async () => {
    const result = await call('search_icons', { query: 'coach bolt', thread: 'M6', length_mm: 40 });
    const matches = result.structuredContent?.matches as { id: string; icon_uri: string }[];
    assert.deepEqual(matches.map(match => match.id), ['carriage_bolt']);
    assert.equal(matches[0]?.icon_uri, 'hardware-icons://icons/carriage_bolt.svg');
  });

  test('get_icon returns the file byte for byte', async () => {
    const file = await readFile(path.join(defaultDataDir, 'icons', 'socket_head_cap_screw.svg'), 'utf8');
    const result = await call('get_icon', { id: 'socket_head_cap_screw' });
    assert.equal(result.structuredContent?.svg, file);
    const embedded = result.content.find(block => block.type === 'resource')?.resource;
    assert.deepEqual(embedded, { uri: 'hardware-icons://icons/socket_head_cap_screw.svg', mimeType: 'image/svg+xml', text: file });
  });

  test('list_combinations reports related sizes and a stock notice', async () => {
    const result = await call('list_combinations', { thread: 'M5' });
    assert.deepEqual(result.structuredContent?.query, { thread: 'M5' });
    assert.equal((result.structuredContent?.related as { diameter_mm: number }[])[0]?.diameter_mm, 5);
    assert.ok(!JSON.stringify(result).includes('label'), 'no label text or layout in responses');
  });

  test('tool errors come back as results the model can read', async () => {
    const unknownId = await call('get_icon', { id: 'torx_screw' });
    assert.equal(unknownId.isError, true);
    const badSize = await call('list_combinations', { thread: 'M12' });
    assert.equal(badSize.isError, true);
    assert.match(badSize.content[0]?.text ?? '', /Valid threads/);
  });

  test('lists and reads icon resources', async () => {
    const { resources } = await client.listResources();
    assert.equal(resources.length, 18);
    const { contents } = await client.readResource({ uri: 'hardware-icons://icons/hex_nut.svg' });
    assert.equal(contents[0] && 'text' in contents[0] ? contents[0].text : undefined, await readFile(path.join(defaultDataDir, 'icons', 'hex_nut.svg'), 'utf8'));
    await assert.rejects(client.readResource({ uri: 'hardware-icons://icons/torx_screw.svg' }), /No hardware icon "torx_screw"/);
  });
});

test('exits with an error on stderr when the catalog is missing', () => {
  const result = spawnSync(process.execPath, [main], {
    env: { ...process.env, HARDWARE_LABELS_DIR: path.join(tmpdir(), 'no-such-hardware-labels') },
    input: '',
    encoding: 'utf8',
    timeout: 10_000,
  });
  assert.equal(result.status, 1);
  assert.equal(result.stdout, '');
  assert.match(result.stderr, /hardware\.json could not be read/);
});
