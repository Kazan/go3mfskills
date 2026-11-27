// Runs the built image the way an MCP client does. Build it first with `npm run docker:build`.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { test } from 'node:test';

import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';

import { defaultDataDir } from '../src/catalog.ts';

const image = process.env.HARDWARE_ICONS_IMAGE ?? 'hardware-icons-mcp';

test(`${image} serves icons over stdio`, async () => {
  const client = new Client({ name: 'docker-smoke', version: '0.0.0' });
  await client.connect(
    new StdioClientTransport({
      command: 'docker',
      args: ['run', '-i', '--rm', '--network', 'none', '--read-only', '--cap-drop', 'ALL', image],
      stderr: 'inherit',
    }),
  );
  try {
    const { resources } = await client.listResources();
    assert.equal(resources.length, 18);
    const result = (await client.callTool({ name: 'get_icon', arguments: { id: 'hex_nut' } })) as { structuredContent?: { svg?: string } };
    assert.equal(result.structuredContent?.svg, await readFile(path.join(defaultDataDir, 'icons', 'hex_nut.svg'), 'utf8'));
  } finally {
    await client.close();
  }
});
