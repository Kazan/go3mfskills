import { serveStdio } from '@modelcontextprotocol/server/stdio';

import packageJson from '../package.json' with { type: 'json' };
import { CatalogError, loadCatalog } from './catalog.ts';
import { createServer } from './server.ts';

// stdout carries MCP messages only, so every log line goes to stderr.
let catalog;
try {
  catalog = await loadCatalog();
} catch (error) {
  console.error(error instanceof CatalogError ? error.message : error);
  process.exit(1);
}

const handle = serveStdio(() => createServer(catalog, packageJson.version), {
  onerror: error => console.error('hardware-icons:', error),
});
console.error(`hardware-icons ${packageJson.version}: serving ${catalog.types.length} icons from ${catalog.dataDir}`);

// Node runs as PID 1 in Docker, which ignores signals without a handler.
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    handle.close().finally(() => process.exit(0));
  });
}
