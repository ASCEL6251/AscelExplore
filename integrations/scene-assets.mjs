import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const cache = new URL('../public/d/', import.meta.url);
const source = new URL('https://orvae.undreamstudio.com/d/');
const pending = new Map();

async function loadAsset(name) {
  const file = new URL(name, cache);
  try {
    return await readFile(file);
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }

  // Preserve the exact bytes requested by the original scene player.
  const response = await fetch(new URL(name, source), { signal: AbortSignal.timeout(90000) });
  if (!response.ok) throw new Error(`Scene asset ${name}: HTTP ${response.status}`);
  const bytes = Buffer.from(await response.arrayBuffer());
  await mkdir(cache, { recursive: true });
  const temporary = new URL(name + '.' + randomUUID(), cache);
  await writeFile(temporary, bytes);
  await rename(temporary, file);
  return bytes;
}

function serveSceneAssets(server) {
  server.middlewares.use(async (request, response, next) => {
    const match = /^\/d\/([a-f0-9]{20}\.bin)(?:\?.*)?$/.exec(request.url || '');
    if (!match || !['GET', 'HEAD'].includes(request.method)) return next();
    const name = match[1];
    try {
      if (!pending.has(name)) pending.set(name, loadAsset(name).finally(() => pending.delete(name)));
      const bytes = await pending.get(name);
      response.writeHead(200, {
        'Content-Type': 'application/octet-stream',
        'Content-Length': bytes.length,
        'Cache-Control': 'public, max-age=31536000, immutable'
      });
      response.end(request.method === 'HEAD' ? undefined : bytes);
    } catch (error) {
      console.error(`Unable to serve scene asset from ${fileURLToPath(cache)}`, error.message);
      response.writeHead(502).end('Scene asset unavailable');
    }
  });
}

export default {
  name: 'orvae-scene-assets',
  configureServer: serveSceneAssets,
  configurePreviewServer: serveSceneAssets
};
